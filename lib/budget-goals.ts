// The goals Budget splits Save and invest across (owner, 28 Dec 2026), shared
// by Budget and Goals so both show the same amount a month. Pure: callers
// pass today.

import { formatINR } from "./format";
import { goalHoldings, type GoalHoldingGroup } from "./goal-holdings";
import { orderGoals } from "./goal-order";
import { holdingLabel } from "./holding-label";
import { closePlan } from "./loan-close";
import { loanView, type Loan } from "./loans";
import {
  ON_GOAL,
  pinKey,
  splitSave,
  type SplitGoal,
  type SplitGoalInput,
} from "./save-split";
import type { SaveLine } from "./simple-budget";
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
 * Save and invest is split by goal, in the order Goals shows them, using the
 * same Required a month as the goal cards. A goal with nothing to put in, or
 * no date, shows only if you set an amount on it. A loan with a Close it by
 * date is a row too, right after the emergency fund.
 */
export function budgetNeeds({
  goals,
  investments,
  loans,
  lines,
  today,
}: {
  goals: TrackedGoal[];
  investments: Investment[];
  loans: Loan[];
  lines: SaveLine[];
  today: string;
}): SplitGoalInput[] {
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
      if ((group.required === null || group.required <= 0) && !pinned)
        return [];
      return [budgetGoalInput(group)];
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
  return [
    ...goalNeeds.slice(0, efEnd + 1),
    ...loanNeeds,
    ...goalNeeds.slice(efEnd + 1),
  ];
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
}): Map<string, GoalBudget> {
  const needs = budgetNeeds(input);
  const pins = budgetPins(input.lines);
  const split = new Map<string, SplitGoal>(
    splitSave(input.save, needs, pins).goals.map((g) => [g.id, g]),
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
    });
  }
  return out;
}
