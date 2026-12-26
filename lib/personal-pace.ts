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

/** A pace needs this many days since the salary before it means anything. */
export const PACE_MIN_DAYS = 3;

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
}: {
  personal: number;
  spent: number;
  lastSalary: string | null;
  today: string;
}): PersonalPace | null {
  if (personal <= 0) return null;
  const { from, next } = salaryWindow(lastSalary, today);
  const daysLeft = Math.max(1, days(today, next));
  const gone = Math.max(1, days(from, today) + 1);
  const left = personal - spent;
  const safe = Math.floor(Math.max(0, left) / daysLeft);
  const rest = `${dayWord(daysLeft)} to salary`;
  if (left < 0)
    return {
      state: "over",
      label: "Over",
      text: `Personal is used up, ${formatINR(-left)} over. The rest comes out of savings. ${rest}.`,
      daysLeft,
    };
  // Too soon after the salary for a pace: just the safe amount.
  if (gone < PACE_MIN_DAYS || spent <= 0)
    return {
      state: "fine",
      label: "On track",
      text: `${formatINR(safe)} a day keeps you inside Personal for the ${rest}.`,
      daysLeft,
    };
  const perDay = Math.round(spent / gone);
  const atSalary = left - perDay * daysLeft;
  if (atSalary < 0) {
    const runsOut = addDays(today, Math.floor(left / perDay));
    return {
      state: "slow",
      label: "Slow down",
      text: `At ${formatINR(perDay)} a day, Personal runs out on ${dayLabel(runsOut)}. Keep to ${formatINR(safe)} a day till salary.`,
      daysLeft,
    };
  }
  return {
    state: "fine",
    label: "On track",
    text: `At ${formatINR(perDay)} a day you'll have ${formatINR(atSalary)} of Personal left at salary. Up to ${formatINR(safe)} a day is fine.`,
    daysLeft,
  };
}
