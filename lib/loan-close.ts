// Close a loan by a date (owner, 26 Dec 2026): the payoff goal folded into
// the loan. What it would take: what's still owed on that date (after the
// EMIs paid until then) plus any foreclosure charge, saved up month by
// month. Pure: callers pass today.

import { emisBetween, monthsBetween } from "./dates";
import { balanceAfter, interestSavedIfClosedAt, type LoanState } from "./loan";

export type ClosePlan =
  | { kind: "on-its-own"; endDate: string | null }
  | { kind: "passed" }
  | {
      kind: "save";
      /** What closing on the date takes. */
      need: number;
      /** Saved up evenly till then. */
      monthly: number;
      months: number;
      interestSaved: number;
    };

/** Null with no date, or nothing owed. */
export function closePlan(
  state: LoanState,
  closeBy: string | null | undefined,
  today: string,
): ClosePlan | null {
  if (!closeBy || state.balance <= 0) return null;
  if (closeBy <= today) return { kind: "passed" };
  const hasEmi = state.emi > 0;
  const k = hasEmi ? emisBetween(today, closeBy, state.emiDay) : 0;
  if (hasEmi && state.monthsLeft !== null && k >= state.monthsLeft)
    return { kind: "on-its-own", endDate: state.endDate };
  const owed = hasEmi
    ? Math.round(balanceAfter(state.balance, state.ratePct, state.emi, k))
    : state.balance;
  const need = owed + Math.round(owed * state.feeRate);
  const months = Math.max(1, monthsBetween(today, closeBy));
  return {
    kind: "save",
    need,
    monthly: Math.ceil(need / months),
    months,
    interestSaved: hasEmi ? interestSavedIfClosedAt(state, k) : 0,
  };
}
