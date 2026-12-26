import { requiredSip, type TrackedGoal } from "./tracker";

/** Suggested monthly amounts round up to this step. */
export const SAVE_STEP = 500;
export const roundUpToStep = (n: number, step = SAVE_STEP) =>
  n <= 0 ? 0 : Math.ceil(n / step) * step;

/** Monthly money already going into this goal straight from salary (EPF, NPS). */
export function employerMonthly(goal: Pick<TrackedGoal, "lines">): number {
  return (goal.lines ?? [])
    .filter((l) => l.investment.paidByEmployer)
    .reduce((s, l) => s + l.monthlySip, 0);
}

/**
 * Monthly funding still needed from your own saving, rounded up to ₹500.
 * Counts what's already saved, then takes off what your employer pays in for
 * you (holdings marked "Paid by employer"), since that never leaves your salary.
 * Your own SIPs are not taken off: this is the total to plan, not the gap.
 */
export function goalRequiredSip(goal: TrackedGoal): number | null {
  // A fund needs exactly what you set it to take each month.
  if (goal.type === "savings_fund") return goal.fundMonthly ?? 0;
  const employer = employerMonthly(goal);
  // Always keep this much: what tops it back up to the target, this month.
  if (goal.keepFull)
    return roundUpToStep(goal.target - goal.current - employer, 100);
  if (goal.billsFund)
    return roundUpToStep(goal.billsFund.monthlyNeed - employer);
  if (goal.months === null || goal.months <= 0) return null;
  return roundUpToStep(
    requiredSip(goal.futureTarget, goal.current, goal.returnPct, goal.months) -
      employer,
  );
}
