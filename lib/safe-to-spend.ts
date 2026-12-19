// Safe to spend this month (owner, 19 Dec 2026): the one calm number Status
// leads with. Your Budget's Personal, minus what you've spent on cards so
// far this calendar month (from alert emails). When the bank can't cover
// even that after bills due now, it's the smaller number. Pure.

export interface SafeToSpend {
  /** What you can still spend this month, never below 0. */
  amount: number;
  /** Personal a month, from Budget. */
  personal: number;
  /** Card spends this month so far. */
  spent: number;
  /** Over Personal already, by this much (0 when not). */
  over: number;
  /** The bank after bills due now is the limit, not Personal. */
  bankLimited: boolean;
}

/**
 * Null without a Budget (no Personal to start from). `bankLeft` is Status's
 * This month (bank minus what's due now), or null with no bank balance.
 */
export function safeToSpend(
  personal: number | null,
  spent: number,
  bankLeft: number | null,
): SafeToSpend | null {
  if (personal === null) return null;
  const left = personal - spent;
  const byBank = bankLeft === null ? null : Math.max(0, bankLeft);
  const bankLimited = byBank !== null && byBank < Math.max(0, left);
  return {
    amount: bankLimited ? byBank! : Math.max(0, left),
    personal,
    spent,
    over: Math.max(0, -left),
    bankLimited,
  };
}
