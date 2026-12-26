// The Status card's read on spending (owner, 26 Dec 2026): judged on
// Personal only (Personal minus what's gone since the salary), and Slow down
// only when, at the pace so far, Personal won't last till the next salary.
// Pure: callers pass today and every number in.

import { formatINR } from "./format";
import { salaryWindow } from "./wish-plan";

export type PaceState = "fine" | "slow" | "over";

export interface PersonalPace {
  state: PaceState;
  /** "On track", "Slow down", "Over". */
  label: string;
  /** "₹740 a day • 27 days until salary" (owner, 26 Dec 2026: that's all). */
  text: string;
  /** A short nudge when spending is too fast, else null. */
  hint: string | null;
  daysLeft: number;
}

/**
 * Until this many days after the salary, the pace is your usual daily
 * spend (the last 3 months): a few days of spending after payday aren't a
 * pace yet (owner, 26 Dec 2026).
 */
export const PACE_MIN_DAYS = 7;

/** Below this much a day of Personal left, it's Slow down (owner). */
export const SLOW_BELOW = 500;

const days = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const dayWord = (n: number) => (n === 1 ? "1 day" : `${n} days`);

/** Null with no Personal in the budget: nothing to judge against. */
export function personalPace({
  personal,
  spent,
  lastSalary,
  today,
  usual = null,
}: {
  personal: number;
  spent: number;
  lastSalary: string | null;
  today: string;
  /** Your usual Personal spending a month (last 3 months), or null. */
  usual?: number | null;
}): PersonalPace | null {
  if (personal <= 0) return null;
  const { from, next } = salaryWindow(lastSalary, today);
  const daysLeft = Math.max(1, days(today, next));
  const gone = Math.max(1, days(from, today) + 1);
  const left = personal - spent;
  const safe = Math.floor(Math.max(0, left) / daysLeft);
  const text = `${formatINR(safe)} a day • ${dayWord(daysLeft)} until salary`;
  const slow: PersonalPace = {
    state: "slow",
    label: "Slow down",
    text,
    hint: "Reduce spending to make the money last till salary.",
    daysLeft,
  };
  if (left < 0)
    return {
      state: "over",
      label: "Over",
      text,
      hint: `Personal is used up, ${formatINR(-left)} over. Cut back to make the money last till salary.`,
      daysLeft,
    };
  // Slow down under ₹500 a day left (owner, 26 Dec 2026), whatever the pace.
  if (safe < SLOW_BELOW) return slow;
  // Early on, your usual daily spend is the pace; with none, it's fine.
  const early = gone < PACE_MIN_DAYS;
  if ((early && !usual) || (!early && spent <= 0))
    return { state: "fine", label: "On track", text, hint: null, daysLeft };
  const perDay = early ? usual! / 30 : spent / gone;
  if (left - Math.round(perDay) * daysLeft < 0) return slow;
  return { state: "fine", label: "On track", text, hint: null, daysLeft };
}
