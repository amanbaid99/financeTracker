// The Status card's read on spending (owner, 28 Dec 2026: "make it
// simple"): Overall divided by the days until the next salary. Under ₹500
// a day, it's Slow down. That's all. Pure: callers pass today and the
// numbers in.

import { formatINR } from "./format";
import { salaryWindow } from "./wish-plan";

export type PaceState = "fine" | "slow";

export interface PersonalPace {
  state: PaceState;
  /** "On track" or "Slow down". */
  label: string;
  /** "₹1,619 a day • 32 days until salary". */
  text: string;
  /** A short nudge under ₹500 a day, else null. */
  hint: string | null;
  daysLeft: number;
}

/** Below this much a day till salary, it's Slow down (owner). */
export const SLOW_BELOW = 500;

const days = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const dayWord = (n: number) => (n === 1 ? "1 day" : `${n} days`);

/** Overall (the big number on Status) spread over the days till salary. */
export function overallPace({
  overall,
  lastSalary,
  today,
}: {
  overall: number;
  lastSalary: string | null;
  today: string;
}): PersonalPace {
  const { next } = salaryWindow(lastSalary, today);
  const daysLeft = Math.max(1, days(today, next));
  const perDay = Math.floor(Math.max(0, overall) / daysLeft);
  const text = `${formatINR(perDay)} a day • ${dayWord(daysLeft)} until salary`;
  return perDay < SLOW_BELOW
    ? {
        state: "slow",
        label: "Slow down",
        text,
        hint: `Under ${formatINR(SLOW_BELOW)} a day till salary. Go easy.`,
        daysLeft,
      }
    : { state: "fine", label: "On track", text, hint: null, daysLeft };
}

/** What to keep a day till salary before suggesting a loan payment (owner). */
export const KEEP_A_DAY = 1000;

/**
 * How much could go to a loan from your own savings (owner, 28 Dec 2026):
 * Overall above ₹1,000 a day till salary, rounded down to ₹500, no more
 * than what's left on the loan. Null under ₹500. Only a suggestion: it
 * opens Log payment filled in, and you press Save.
 */
export function spareForLoan({
  overall,
  daysLeft,
  outstanding,
}: {
  overall: number;
  daysLeft: number;
  outstanding: number;
}): number | null {
  const spare = overall - KEEP_A_DAY * Math.max(1, daysLeft);
  const amount = Math.min(outstanding, Math.floor(spare / 500) * 500);
  return amount >= 500 ? amount : null;
}
