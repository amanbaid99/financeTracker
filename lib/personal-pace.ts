// The Status card's read on spending (owner, 28 Dec 2026: "make it
// simple"): Overall divided by the days until the next salary. Orange under
// ₹800 a day, red under ₹600. Pure: callers pass today and the
// numbers in.

import { formatINR } from "./format";
import { salaryWindow } from "./wish-plan";

export type PaceState = "fine" | "tight" | "slow";

export interface PersonalPace {
  state: PaceState;
  /** "On track", "Getting tight" or "Slow down". */
  label: string;
  /** "₹1,619 a day • 32 days until salary". */
  text: string;
  /** A short nudge under ₹800 a day, else null. */
  hint: string | null;
  daysLeft: number;
}

/** Under this much a day till salary: orange, Getting tight (owner). */
export const TIGHT_BELOW = 800;
/** Under this much a day till salary: red, Slow down (owner). */
export const SLOW_BELOW = 600;

const days = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const dayWord = (n: number) => (n === 1 ? "1 day" : `${n} days`);

/**
 * Overall (the big number on Status) spread over the days till salary
 * (owner, 28 Dec 2026): On track from ₹800 a day, orange under ₹800, red
 * under ₹600.
 */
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
  if (perDay < SLOW_BELOW)
    return {
      state: "slow",
      label: "Slow down",
      text,
      hint: `Under ${formatINR(SLOW_BELOW)} a day till salary. Spend only on what you need.`,
      daysLeft,
    };
  if (perDay < TIGHT_BELOW)
    return {
      state: "tight",
      label: "Getting tight",
      text,
      hint: `Under ${formatINR(TIGHT_BELOW)} a day till salary. Go easy.`,
      daysLeft,
    };
  return { state: "fine", label: "On track", text, hint: null, daysLeft };
}

/** What to keep a day till salary before suggesting a loan payment (owner). */
export const KEEP_A_DAY = 1200;

/**
 * How much could go to a loan from your own savings (owner, 28 Dec 2026):
 * Overall above ₹1,200 a day till salary, rounded down to ₹1,000, no more
 * than what's left on the loan. Null under ₹1,000 (unless that's all that's
 * left). Only a suggestion: it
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
  // In ₹1,000s (owner, 28 Dec 2026); the last payment can be what's left.
  const amount = Math.min(outstanding, Math.floor(spare / 1000) * 1000);
  return amount >= 1000 || (amount > 0 && amount === outstanding)
    ? amount
    : null;
}
