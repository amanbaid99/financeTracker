// The emergency fund is one goal: a number of months of your Budget's fixed
// costs (EMIs included). Its target is worked out from those costs each time
// goals load, so it follows your Budget without being saved again.

/** A month of fixed costs, rounded up to the next ₹10,000 (owner's choice). */
export function emergencyMonthlyCost(monthlyCosts: number): number | null {
  if (!Number.isFinite(monthlyCosts) || monthlyCosts <= 0) return null;
  return Math.ceil(monthlyCosts / 10000) * 10000;
}

/** Month-based emergency goals get their target from costs; a typed amount stays as it is. */
export function withEmergencyTarget<
  T extends { type: string; target: number; emergencyTargetMonths?: number },
>(goal: T, monthlyCosts: number): T {
  const months = goal.emergencyTargetMonths;
  if (goal.type !== "emergency_fund" || !months || months < 1) return goal;
  const perMonth = emergencyMonthlyCost(monthlyCosts);
  return perMonth
    ? {
        ...goal,
        target: perMonth * months,
        targetType: "future",
        inflationPct: null,
      }
    : goal;
}
