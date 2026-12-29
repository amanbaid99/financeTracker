// One-time move of an older budget to Save and invest items (owner, 28 Dec
// 2026). Budget used to split Save and invest by goal; now it's a list of
// items you set by hand, with no link to goals, investments or loans. An
// older budget keeps today's numbers: each amount it showed becomes an item
// with the same name. Pure: callers pass today.

import { formatINR } from "./format";
import { goalHoldings, type GoalHoldingGroup } from "./goal-holdings";
import { orderGoals } from "./goal-order";
import { holdingLabel } from "./holding-label";
import { closePlan } from "./loan-close";
import { loanView, type Loan } from "./loans";
import {
  ON_GOAL,
  pinKey,
  saveKindOf,
  splitSave,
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

/**
 * Today's goal split as items: one per holding (or per goal or loan with no
 * holding), named as Budget showed it, with the amount it had. Budgets that
 * already have items are returned as they are.
 */
export function itemsFromGoals(
  b: SimpleBudget,
  needs: SplitGoalInput[],
): SimpleBudget {
  if (b.itemsByHand) return b;
  const split = splitSave(b.save, needs, budgetPins(b.lines));
  const items = new Map<string, SaveLine>();
  for (const g of split.goals)
    for (const l of g.leaves) {
      if (l.amount <= 0) continue;
      const key = l.holdingId ?? `goal-${g.id}`;
      const prev = items.get(key);
      if (prev) {
        prev.amount += l.amount;
        continue;
      }
      const category = needs
        .find((n) => n.id === g.id)
        ?.holdings.find((h) => h.id === l.holdingId)?.category;
      items.set(key, {
        id: `item-${key}`.slice(0, 100),
        name: l.name.trim().slice(0, 60) || "Investment",
        amount: l.amount,
        goalId: null,
        holdingId: l.holdingId,
        item: true,
        saveKind: saveKindOf(g.type, l.holdingId ? category : null),
      });
    }
  return { ...b, lines: [...items.values()].slice(0, 30), itemsByHand: true };
}

/** A holding as a Save and invest row: its name and savings or investment. */
export interface BudgetHolding {
  id: string;
  name: string;
  saveKind: "savings" | "investments";
}

/**
 * Items made before holdings showed on Budget carry the holding only in
 * their id (`item-<holding id>`): give them the holding back, so its amount
 * sits on its row. Amounts on a holding take its current type.
 */
export function linkItems(b: SimpleBudget, holdings: BudgetHolding[]) {
  const byId = new Map(holdings.map((h) => [h.id, h]));
  return {
    ...b,
    lines: b.lines.map((l) => {
      if (!l.item) return l;
      const id = l.holdingId ?? (l.id.startsWith("item-") ? l.id.slice(5) : "");
      const h = byId.get(id);
      // A holding's amount counts as savings or investment by the holding
      // as it is now, so a rule change reaches amounts already set.
      return h ? { ...l, holdingId: h.id, saveKind: h.saveKind } : l;
    }),
  };
}
