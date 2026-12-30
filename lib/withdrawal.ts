/** Amount invested after taking money out, in proportion to what's left. */
export function investedAfterWithdrawal(
  oldInvested: number,
  oldValue: number,
  newValue: number,
): number {
  if (oldValue <= 0) return oldInvested;
  return Math.round((oldInvested * Math.max(0, newValue)) / oldValue);
}
