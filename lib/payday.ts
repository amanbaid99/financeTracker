// Payday (owner, 26 Dec 2026): salary comes on the last working day of the
// month: the last day, moved back past Saturdays, Sundays and bank
// holidays. Bank holidays are Maharashtra's (the salary lands in a Mumbai
// account), from FIMMDA's published lists. Add each new year's list here
// when it's out; a year with no list only skips weekends. Pure.

import { addMonths } from "./dates";

/** Maharashtra bank holidays that fall on a weekday. */
const HOLIDAYS = new Set([
  // 2026
  "2026-01-26",
  "2026-02-19",
  "2026-03-03",
  "2026-03-19",
  "2026-03-26",
  "2026-03-31",
  "2026-04-03",
  "2026-04-14",
  "2026-05-01",
  "2026-05-28",
  "2026-06-26",
  "2026-08-26",
  "2026-09-14",
  "2026-10-02",
  "2026-10-20",
  "2026-11-10",
  "2026-11-24",
  "2026-12-25",
  // 2027
  "2027-01-26",
  "2027-02-19",
  "2027-03-10",
  "2027-03-22",
  "2027-03-26",
  "2027-04-07",
  "2027-04-14",
  "2027-04-15",
  "2027-04-19",
  "2027-05-17",
  "2027-05-20",
  "2027-06-16",
  "2027-10-29",
]);

/** Years whose holidays are in the list above. */
export const HOLIDAY_YEARS = [2026, 2027];

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Not a Saturday, Sunday or bank holiday. */
export function isWorkingDay(day: string): boolean {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
  return dow !== 0 && dow !== 6 && !HOLIDAYS.has(day);
}

/** Payday in the month of `day` (any date in that month). */
export function paydayIn(day: string): string {
  const [y, m] = day.split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 0)); // last day of the month
  while (!isWorkingDay(iso(d))) d.setUTCDate(d.getUTCDate() - 1);
  return iso(d);
}

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};

/** A salary this many days past payday may still be on its way. */
export const LATE_DAYS = 3;

/**
 * The next payday. This month's, unless the salary already came this
 * month (it can come early, as at Christmas) or payday has passed: then
 * next month's. Up to LATE_DAYS after a payday with no salary yet, today:
 * it's due any moment.
 */
export function nextPayday(lastSalary: string | null, today: string): string {
  const first = `${today.slice(0, 8)}01`;
  // Last month's salary still not in, a day or two into this month.
  const prev = paydayIn(addMonths(first, -1));
  const gotPrev = !!lastSalary && lastSalary >= addDays(prev, -10);
  if (!gotPrev && today <= addDays(prev, LATE_DAYS)) return today;
  const here = paydayIn(today);
  const paid = !!lastSalary && lastSalary.slice(0, 7) === today.slice(0, 7);
  if (!paid && here >= today) return here;
  if (!paid && today <= addDays(here, LATE_DAYS)) return today;
  return paydayIn(addMonths(first, 1));
}

/**
 * The salary month: from the salary that came (when the bank emails show
 * one near the last payday) or else the last payday, to the next payday.
 */
export function payWindow(lastSalary: string | null, today: string) {
  const next = nextPayday(lastSalary, today);
  const before = paydayIn(addMonths(`${next.slice(0, 8)}01`, -1));
  const prev =
    before < today ? before : paydayIn(addMonths(`${next.slice(0, 8)}01`, -2));
  const from =
    lastSalary && lastSalary <= today && lastSalary >= addDays(prev, -10)
      ? lastSalary
      : prev;
  return { from, next };
}

/** Payday `months` after the month of `day` (0 = that month's). */
export const paydayAfter = (day: string, months: number) =>
  paydayIn(addMonths(`${day.slice(0, 8)}01`, months));
