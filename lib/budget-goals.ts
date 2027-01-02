// The goals Budget splits Save and invest across, shared by Budget and Goals
// so both show the same amount a month. The app fills each goal by urgency;
// amounts you set stay put. Pure: callers pass today.

import { formatINR } from "./format";
import { goalHoldings, type GoalHoldingGroup } from "./goal-holdings";
import { orderGoals } from "./goal-order";
import { holdingLabel } from "./holding-label";
import { closePlan } from "./loan-close";
import { loanView, type Loan } from "./loans";
import { loanStatus, lockedStatus } from "./locked-sip";
import {
  lockedSplit,
  ON_GOAL,
  pinKey,
  splitSave,
  type SplitGoal,
  type SplitGoalInput,
} from "./save-split";
import type { SaveLine, SimpleBudget } from "./simple-budget";
import type { Investment, TrackedGoal } from "./tracker";

/** Left out of the Budget split: Don't count in Budget, or employer-paid. */
const outsideBudget = (i: { noNewMoney?: boolean; paidByEmployer?: boolean }) =>
  !!i.noNewMoney || !!i.paidByEmployer;

/** A goal as a row of the Budget split, whatever it needs. */
export function budgetGoalInput(group: GoalHoldingGroup): SplitGoalInput {
  const { goal, required, rows } = group;
  return {
    id: goal.id,
    name: goal.name,
    type: goal.type,
    required: required ?? 0,
    fixed: goal.type === "savings_fund",
    // Don't count in Budget, or paid by your employer (owner, 26 Dec 2026):
    // no share of Save and invest, shown greyed under the goal.
    holdings: rows
      .filter((r) => !outsideBudget(r.investment))
      .map((r) => ({
        id: r.investment.id,
        name: holdingLabel(r.investment),
        category: r.investment.category,
      })),
    outside: rows
      .filter((r) => outsideBudget(r.investment))
      .map((r) => ({
        id: r.investment.id,
        name: holdingLabel(r.investment),
        note:
          r.investment.paidByEmployer && r.investment.monthlySip > 0
            ? `${formatINR(r.investment.monthlySip)} a month from your employer`
            : r.investment.paidByEmployer
              ? "Paid by your employer"
              : "Not counted in Budget",
      })),
  };
}

/** Amounts you set on a goal or a holding under it, by `pinKey`. */
export function budgetPins(lines: SaveLine[]): Map<string, number> {
  return new Map(
    lines.flatMap((l) =>
      l.goalId && (l.holdingId || l.wholeGoal)
        ? [[pinKey(l.goalId, l.holdingId ?? ON_GOAL), l.amount] as const]
        : [],
    ),
  );
}

/**
 * Save and invest is split by goal, in the order Goals shows them (owner,
 * 29 Dec 2026: automatic again, by urgency, no thinking). Each goal gets up
 * to what it needs a month; amounts you set stay put; what's left goes to
 * the last goal (lib/save-split.ts). A goal with nothing to put in shows
 * only if you set an amount on it; one with no date always shows, at what
 * you set (₹0 by default). A loan with a Close it by
 * date is a row too, right after the emergency fund. Each row's status is
 * for the amount it gets.
 */
export function budgetNeeds({
  goals,
  investments,
  loans,
  lines,
  today,
  save,
  sipStart,
}: {
  goals: TrackedGoal[];
  investments: Investment[];
  loans: Loan[];
  lines: SaveLine[];
  today: string;
  /** Save and invest a month, to work out each row's status. */
  save?: number;
  /** When your SIPs start, yyyy-mm-dd: what goals need counts from then. */
  sipStart?: string;
}): SplitGoalInput[] {
  const byId = new Map(goals.map((g) => [g.id, g] as const));
  const rank = new Map(
    orderGoals(goals, today).map((x, i) => [x.id, i] as const),
  );
  const goalNeeds = goalHoldings(goals, investments, today)
    .groups.toSorted(
      (a, b) => (rank.get(a.goal.id) ?? 0) - (rank.get(b.goal.id) ?? 0),
    )
    .flatMap((group) => {
      const pinned = lines.some(
        (l) => l.goalId === group.goal.id && (l.holdingId || l.wholeGoal),
      );
      // SIPs that start later need a little more a month.
      const needed = sipStart
        ? lockedStatus(group.goal, 0, today, false, sipStart).needed
        : group.required;
      const required = needed ?? group.required;
      // No date (owner, 2 Jan 2027, a Backup goal): always listed, at ₹0
      // unless you type an amount, and never given what's left over.
      const undated = !group.goal.targetDate;
      if (undated)
        return [{ ...budgetGoalInput({ ...group, required: 0 }), fixed: true }];
      if ((required === null || required <= 0) && !pinned) return [];
      return [budgetGoalInput({ ...group, required })];
    });
  const loanNeeds = loans.flatMap((loan): SplitGoalInput[] => {
    if (loan.cardId) return [];
    const v = loanView(loan, today);
    if (v.closed) return [];
    const plan = closePlan(v.state, loan.closeBy, today);
    if (plan?.kind !== "save") return [];
    return [
      {
        id: loan.id,
        name: loan.name,
        type: "loan",
        required: plan.monthly,
        holdings: [],
      },
    ];
  });
  const efEnd = goalNeeds.findLastIndex((n) => n.type === "emergency_fund");
  const list = [
    ...goalNeeds.slice(0, efEnd + 1),
    ...loanNeeds,
    ...goalNeeds.slice(efEnd + 1),
  ];
  // What each row gets: the split itself, or what you set when there's no
  // Save and invest to share.
  const pins = budgetPins(lines);
  const amounts = new Map(
    (save === undefined
      ? lockedSplit(list, pins)
      : splitSave(save, list, pins).goals
    ).map((g) => [g.id, g.amount] as const),
  );
  return list.map((n) => {
    const amount = amounts.get(n.id) ?? 0;
    const goal = byId.get(n.id);
    return {
      ...n,
      status: goal
        ? lockedStatus(goal, amount, today, false, sipStart)
        : loanStatus(amount, n.required),
    };
  });
}

/** What Budget puts on a goal a month, for the Goals page. */
export interface GoalBudget {
  amount: number;
  /** Any amount here was set by you. */
  pinned: boolean;
  /** Where it goes: each holding, or the goal itself when it has none. */
  leaves: { holdingId: string | null; name: string; amount: number }[];
  /** Save and invest a month, and what you set on other goals. */
  save: number;
  pinnedElsewhere: number;
  /** How it does on its locked SIP. */
  status: import("./locked-sip").LockStatus | null;
  /** What the app would put on each leaf if you hadn't set amounts here. */
  suggested: number[];
}

/**
 * What the app recommends for each of a goal's leaves: the automatic split
 * with your amounts on this goal left out, so the rest stays put (owner, 31
 * Dec 2026: Use recommended on Budget and Goals).
 */
export function recommendedFor(
  save: number,
  goals: SplitGoalInput[],
  pins: Map<string, number>,
  goalId: string,
  leaves: { holdingId: string | null }[],
): number[] {
  const others = new Map(
    [...pins].filter(([k]) => !k.startsWith(`${goalId}:`)),
  );
  const auto = splitSave(save, goals, others).goals.find(
    (x) => x.id === goalId,
  );
  return leaves.map(
    (l) => auto?.leaves.find((a) => a.holdingId === l.holdingId)?.amount ?? 0,
  );
}

/**
 * Each open goal's share of Save and invest, as Budget shows it. Goals that
 * Budget leaves out get ₹0, with the holdings you could set amounts on.
 */
export function goalBudgets(input: {
  goals: TrackedGoal[];
  investments: Investment[];
  loans: Loan[];
  lines: SaveLine[];
  save: number;
  today: string;
  sipStart?: string;
}): Map<string, GoalBudget> {
  const needs = budgetNeeds(input);
  const pins = budgetPins(input.lines);
  const split = new Map<string, SplitGoal>(
    splitSave(input.save, needs, pins).goals.map((g) => [
      g.id,
      { ...g, status: needs.find((n) => n.id === g.id)?.status },
    ]),
  );
  const out = new Map<string, GoalBudget>();
  for (const group of goalHoldings(input.goals, input.investments, input.today)
    .groups) {
    const id = group.goal.id;
    const s = split.get(id);
    const leaves = s
      ? s.leaves.map(({ holdingId, name, amount }) => ({
          holdingId,
          name,
          amount,
        }))
      : (() => {
          const g = budgetGoalInput(group);
          return g.holdings.length
            ? g.holdings.map((h) => ({
                holdingId: h.id,
                name: h.name,
                amount: 0,
              }))
            : [{ holdingId: null, name: g.name, amount: 0 }];
        })();
    const pinnedElsewhere = input.lines
      .filter(
        (l) => l.goalId !== id && l.goalId && (l.holdingId || l.wholeGoal),
      )
      .reduce((sum, l) => sum + l.amount, 0);
    out.set(id, {
      amount: s?.amount ?? 0,
      pinned: s?.pinned ?? false,
      leaves,
      save: input.save,
      pinnedElsewhere,
      status:
        s?.status ??
        lockedStatus(group.goal, 0, input.today, false, input.sipStart),
      suggested: recommendedFor(input.save, needs, pins, id, leaves),
    });
  }
  return out;
}

/**
 * Budget was a list of items for a day (28 Dec 2026). An amount set then on
 * a holding has a holding but no goal: it becomes an amount you set on the
 * goal that holding pays for, so it stays put (owner, 29 Dec 2026). Amounts
 * of ₹0, typed names and holdings on no goal are dropped on the next save.
 */
export function itemsToPins(
  b: SimpleBudget,
  goals: TrackedGoal[],
): SimpleBudget {
  if (!b.lines.some((l) => l.holdingId && !l.goalId)) return b;
  const goalOf = (holdingId: string) =>
    goals
      .flatMap((g) =>
        g.lines
          .filter((l) => l.investment.id === holdingId && l.percent > 0)
          .map((l) => ({ goalId: g.id, percent: l.percent })),
      )
      .toSorted((x, y) => y.percent - x.percent)[0]?.goalId ?? null;
  return {
    ...b,
    lines: b.lines.flatMap((l) => {
      if (!l.holdingId || l.goalId) return [l];
      const goalId = goalOf(l.holdingId);
      if (!goalId || l.amount <= 0) return [];
      return [
        {
          id: `pin-${goalId}-${l.holdingId}`,
          name: l.name,
          amount: l.amount,
          goalId,
          holdingId: l.holdingId,
        },
      ];
    }),
  };
}
