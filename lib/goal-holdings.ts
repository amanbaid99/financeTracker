// Net worth's Goals view: each goal with the holdings that pay for it, then
// the money not on any goal. Pure: callers pass today.

import { goalAim, isReached } from "./goal-aim";
import { orderGoals } from "./goal-order";
import { employerMonthly, goalRequiredSip } from "./goal-required-sip";
import type { Investment, TrackedGoal } from "./tracker";

export interface GoalHoldingRow {
  investment: Investment;
  /** Share of the holding on this goal, 0 to 100. */
  percent: number;
  /** That share of its value and monthly SIP, in rupees. */
  value: number;
  monthlySip: number;
}

export interface GoalHoldingGroup {
  goal: TrackedGoal;
  rows: GoalHoldingRow[];
  value: number;
  monthlySip: number;
  /** What the goal aims for in today's money (null for loans). */
  aim: number | null;
  /** Saved share of the aim, 0 to 1 (null for loans). */
  progress: number | null;
  /**
   * Required a month from your own saving (the goal card's Required line),
   * or null when it can't be worked out (no date, date passed).
   */
  required: number | null;
  /** Your own SIPs on this goal a month (employer-paid ones left out). */
  ownMonthly: number;
}

const share = (amount: number, percent: number) =>
  Math.round((amount * percent) / 100);

/**
 * Goals in the Goals order, each with its holdings (largest first). Finished
 * goals and loans their EMIs close only show when money is linked to them.
 * `unlinked` holds each holding's share that no goal has.
 */
export function goalHoldings(
  goals: TrackedGoal[],
  investments: Investment[],
  today: string,
): {
  groups: GoalHoldingGroup[];
  unlinked: GoalHoldingRow[];
  unlinkedValue: number;
} {
  const used = new Map<string, number>();
  const groups: GoalHoldingGroup[] = [];
  for (const goal of orderGoals(goals, today)) {
    const rows = goal.lines
      .filter((l) => l.percent > 0)
      .map((l) => ({
        investment: l.investment,
        percent: l.percent,
        value: share(l.investment.value, l.percent),
        monthlySip: share(l.investment.monthlySip, l.percent),
      }))
      .sort((a, b) => b.value - a.value);
    for (const r of rows)
      used.set(r.investment.id, (used.get(r.investment.id) ?? 0) + r.percent);
    const idle =
      isReached(goal) ||
      goal.status === "reached" ||
      !!(goal.loanState && goal.emisCloseFirst);
    if (!rows.length && idle) continue;
    const aim = goal.loanState ? null : goalAim(goal);
    const value = rows.reduce((s, r) => s + r.value, 0);
    const monthlySip = rows.reduce((s, r) => s + r.monthlySip, 0);
    groups.push({
      goal,
      rows,
      value,
      monthlySip,
      required: goalRequiredSip(goal),
      ownMonthly: Math.max(0, monthlySip - Math.round(employerMonthly(goal))),
      aim,
      progress:
        aim === null ? null : aim > 0 ? Math.min(1, goal.current / aim) : 1,
    });
  }
  const unlinked = investments
    .map((investment) => {
      const percent = Math.max(0, 100 - (used.get(investment.id) ?? 0));
      return {
        investment,
        percent,
        value: share(investment.value, percent),
        monthlySip: share(investment.monthlySip, percent),
      };
    })
    .filter((r) => r.percent > 0.01 && (r.value > 0 || r.monthlySip > 0))
    .sort((a, b) => b.value - a.value);
  return {
    groups,
    unlinked,
    unlinkedValue: unlinked.reduce((s, r) => s + r.value, 0),
  };
}
