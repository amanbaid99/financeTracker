// EMIs on a credit card (a purchase turned into EMIs). Each one is a loan
// linked to the card. The card's outstanding in the bank's app includes the
// whole principal still to pay, and each bill moves one EMI into the billed
// amount. So what's "ahead" is the principal not billed yet: it's debt (net
// worth counts it), but not money due this month. Pure: callers pass today.

import { addMonths, emisBetween, parseISODate } from "./dates";
import { balanceAfter } from "./loan";
import type { Loan } from "./loans";

export interface CardEmiView {
  loan: Loan;
  /** EMIs billed so far, counting the first EMI date. */
  billed: number;
  total: number;
  /** Principal still inside the card's outstanding, not billed yet. */
  ahead: number;
  /** When the next EMI is billed; null once all are billed. */
  nextOn: string | null;
}

/** Saved as a loan from one month before the first EMI, so the loan maths line up. */
export const cardEmiStart = (firstEmi: string) => addMonths(firstEmi, -1);

/**
 * The yearly rate that makes `emi` clear `amount` in exactly `months`, rounded
 * down to 2 decimals so the last EMI clears it. Banks quote a higher rate but
 * charge a short first month, so their EMI is lower than the plain formula
 * gives: working back from the EMI keeps the schedule on the bank's numbers.
 * Null when the EMIs don't add up to the amount.
 */
export function cardEmiRate(
  amount: number,
  emi: number,
  months: number,
): number | null {
  if (emi * months < amount) return null;
  let lo = 0;
  let hi = 60;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (balanceAfter(amount, mid, emi, months) > 0) hi = mid;
    else lo = mid;
  }
  return Math.floor(lo * 100) / 100;
}

export function cardEmiView(l: Loan, today: string): CardEmiView | null {
  if (!l.cardId || !l.firstEmi || !l.totalEmis || !l.principal || !l.emi)
    return null;
  const day = parseISODate(l.firstEmi).d;
  const billed = Math.min(
    l.totalEmis,
    emisBetween(cardEmiStart(l.firstEmi), today, day),
  );
  return {
    loan: l,
    billed,
    total: l.totalEmis,
    ahead:
      billed >= l.totalEmis
        ? 0
        : Math.round(balanceAfter(l.principal, l.ratePct, l.emi, billed)),
    nextOn: billed >= l.totalEmis ? null : addMonths(l.firstEmi, billed),
  };
}

/** EMIs still running on one card, soonest to finish first. */
export function cardEmis(loans: Loan[], cardId: string, today: string) {
  return loans
    .filter((l) => l.cardId === cardId)
    .map((l) => cardEmiView(l, today))
    .filter((v): v is CardEmiView => !!v && v.ahead > 0)
    .sort((a, b) => a.total - a.billed - (b.total - b.billed));
}

/** Principal not billed yet across a card's EMIs. */
export const emisAhead = (loans: Loan[], cardId: string, today: string) =>
  cardEmis(loans, cardId, today).reduce((s, v) => s + v.ahead, 0);
