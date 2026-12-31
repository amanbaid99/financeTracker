// Salary days (owner, 30 Dec 2026). Salary lands on the last
// working day of each month (Monday to Friday). Status uses them for
// guilt-free money until salary (lib/guilt-free.ts).
// Pure: callers pass today (IST).

import { parseISODate } from "./dates";


/** The last Monday to Friday of a month (`m` is 1 to 12). */
export function lastWorkingDay(y: number, m: number): string {
  const d = new Date(Date.UTC(y, m, 0));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
    d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * The next salary day after today. On salary day itself it's next month's:
 * the money has landed, so today's number starts the new month. The same
 * when this month's salary `cameEarly` (before a holiday, say).
 */
export function nextPayday(today: string, cameEarly = false): string {
  const { y, m } = parseISODate(today);
  const thisMonth = lastWorkingDay(y, m);
  if (today < thisMonth && !cameEarly) return thisMonth;
  return m === 12 ? lastWorkingDay(y + 1, 1) : lastWorkingDay(y, m + 1);
}

/** Money in that is never salary, by who sent it. */
export const NOT_SALARY =
  /fund|redemption|card|withdrawal|refund|reversal|interest|dividend|cashback|self/i;

/**
 * This month's salary already landed, before its day: money in of at least
 * half your salary in the 10 days before the last working day, from
 * someone who isn't a fund, a card or you.
 */
export function salaryCameEarly(
  credits: { amount: number; party: string | null; date: string }[],
  today: string,
  salary: number,
  self: string | null = null,
): boolean {
  const { y, m } = parseISODate(today);
  const payday = lastWorkingDay(y, m);
  if (salary <= 0 || today >= payday) return false;
  const from = new Date(Date.parse(`${payday}T00:00:00Z`) - 10 * 864e5)
    .toISOString()
    .slice(0, 10);
  const me = (self ?? "").trim().toLowerCase();
  return credits.some(
    (c) =>
      c.date >= from &&
      c.date <= today &&
      c.amount * 2 >= salary &&
      !NOT_SALARY.test(c.party ?? "") &&
      (!me || (c.party ?? "").trim().toLowerCase() !== me),
  );
}
