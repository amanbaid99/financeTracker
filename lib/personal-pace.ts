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
  /** One plain sentence. */
  text: string;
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

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const dayLabel = (iso: string) =>
  `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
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
  const rest = `${dayWord(daysLeft)} to salary`;
  // On track, unless under ₹500 a day is left (owner, 26 Dec 2026): then
  // Slow down, whatever the pace.
  const fine = (text: string): PersonalPace =>
    safe < SLOW_BELOW
      ? {
          state: "slow",
          label: "Slow down",
          text: `Only ${formatINR(safe)} a day of Personal left for the ${rest}. Keep to that.`,
          daysLeft,
        }
      : { state: "fine", label: "On track", text, daysLeft };
  if (left < 0)
    return {
      state: "over",
      label: "Over",
      text: `Personal is used up, ${formatINR(-left)} over. The rest comes out of savings. ${rest}.`,
      daysLeft,
    };
  // Early on, your usual daily spend; with none, just the safe amount.
  const early = gone < PACE_MIN_DAYS;
  if ((early && !usual) || (!early && spent <= 0))
    return fine(
      `${formatINR(safe)} a day keeps you inside Personal for the ${rest}.`,
    );
  const perDay = Math.round(early ? usual! / 30 : spent / gone);
  const pace = early ? `your usual ${formatINR(perDay)}` : formatINR(perDay);
  const atSalary = left - perDay * daysLeft;
  if (atSalary < 0) {
    const runsOut = addDays(today, Math.floor(left / perDay));
    return {
      state: "slow",
      label: "Slow down",
      text: `At ${pace} a day, Personal runs out on ${dayLabel(runsOut)}. Keep to ${formatINR(safe)} a day till salary.`,
      daysLeft,
    };
  }
  return fine(
    `At ${pace} a day you'll have ${formatINR(atSalary)} of Personal left at salary. Up to ${formatINR(safe)} a day is fine.`,
  );
}
