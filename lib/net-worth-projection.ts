// What you own and what you owe, past and future, on one timeline. The past
// is the recorded daily history. The future is a simple projection: what you
// own grows only by your monthly SIPs (no returns assumed), and loans come
// down on their EMI schedules. Pure: callers pass `today`.

import { addMonths } from "@/lib/dates";
import { loanState, type LoanInput } from "@/lib/loan";

export interface WorthPoint {
  day: string;
  own: number;
  owe: number;
  /** A projected month, not a recorded day. */
  projected: boolean;
}

export interface WorthProjection {
  points: WorthPoint[];
  /** First projected month you own more than you owe, when you don't already. */
  cross: string | null;
  /** You already own at least as much as you owe today. */
  ahead: boolean;
  /** First projected month with nothing left on loans, when it's in the window. */
  debtFree: string | null;
  monthlySip: number;
}

/** The longest look ahead, in months. */
export const MAX_MONTHS = 360;

/**
 * Today's balance becomes the starting point, so the future follows the same
 * EMI each month from here (a confirmed loan doesn't stay flat forever).
 */
function fromToday(input: LoanInput, today: string): LoanInput | null {
  const s = loanState(input, today);
  if (s.balance <= 0) return null;
  return {
    ...input,
    outstanding: s.balance,
    asOf: today,
    confirmed: false,
    emi: s.emi,
    emiDay: s.emiDay,
  };
}

export function projectNetWorth({
  history,
  now,
  loans,
  monthlySip,
  today,
}: {
  /** Recorded days, oldest first. Today's row, if any, is replaced by `now`. */
  history: { day: string; own: number; owe: number }[];
  /** Today's live figures. */
  now: { own: number; owe: number };
  loans: LoanInput[];
  monthlySip: number;
  today: string;
}): WorthProjection {
  const sip = Math.max(0, Math.round(monthlySip));
  const past: WorthPoint[] = history
    .filter((h) => h.day < today)
    .map((h) => ({ ...h, projected: false }));
  past.push({ day: today, own: now.own, owe: now.owe, projected: false });

  const live = loans
    .map((l) => fromToday(l, today))
    .filter((l): l is LoanInput => l !== null);
  const future: WorthPoint[] = [];
  let cross: string | null = null;
  let debtFree: string | null = null;
  let crossAt = -1;
  let freeAt = -1;
  const ahead = now.own >= now.owe;
  for (let k = 1; k <= MAX_MONTHS; k++) {
    const day = addMonths(today, k);
    const owe = Math.round(
      live.reduce((s, l) => s + Math.max(0, loanState(l, day).balance), 0),
    );
    const own = Math.round(now.own + sip * k);
    future.push({ day, own, owe, projected: true });
    if (!ahead && cross === null && own >= owe) {
      cross = day;
      crossAt = k;
    }
    if (freeAt < 0 && owe === 0) {
      freeAt = k;
      debtFree = day;
    }
    // Enough to show the moment that matters, plus a year after it: the
    // crossing when you're behind (a long home loan would squash it), else
    // the month the loans clear.
    const mark = ahead ? freeAt : crossAt;
    if (k >= 24 && mark > 0 && k >= mark + 12) break;
    if (k >= 60 && (ahead || live.length === 0) && freeAt > 0) break;
  }
  // Never crossing (or nothing left to pay): five years is plenty to see why.
  const end =
    cross === null && freeAt < 0 ? Math.min(future.length, 60) : future.length;
  return {
    points: [...past, ...future.slice(0, end)],
    cross,
    ahead,
    debtFree: now.owe > 0 ? debtFree : null,
    monthlySip: sip,
  };
}
