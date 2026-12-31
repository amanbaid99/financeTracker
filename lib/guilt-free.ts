// Guilt-free money until salary (owner, 31 Dec 2026). What's left once
// bills, EMIs and other things due now are paid, card spends since salary
// are counted, and the least you need a day is kept for every day to
// salary. Spending only the daily amount leaves it where it is; only extras
// bring it down. Pure: callers pass today (IST).

import { parseISODate } from "./dates";
import { lastWorkingDay, nextPayday, NOT_SALARY } from "./payday";

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 864e5;
const pad = (n: number) => String(n).padStart(2, "0");

export interface GuiltFree {
  /** yyyy-mm-dd of the next salary. */
  payday: string;
  /** Days to salary: today up to the day before. */
  days: number;
  /** The least you need a day; null when not set on Budget. */
  floor: number | null;
  /** Kept for those days: floor times days. */
  kept: number;
  /** Card spends since salary that aren't on a bill yet. */
  cardSince: number;
  /** Guilt-free left: negative when short even for the basics. */
  left: number;
}

/**
 * The day the last salary landed: the newest money in of at least half your
 * salary in the last 45 days, from someone who isn't a fund, a card or you.
 * Without one, the last working day on or before today.
 */
export function lastSalaryDay(
  credits: { amount: number; party: string | null; date: string }[],
  today: string,
  salary: number,
): string {
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - 45 * 864e5)
    .toISOString()
    .slice(0, 10);
  const seen = credits
    .filter(
      (c) =>
        salary > 0 &&
        c.date >= from &&
        c.date <= today &&
        c.amount * 2 >= salary &&
        !NOT_SALARY.test(c.party ?? ""),
    )
    .map((c) => c.date)
    .sort()
    .at(-1);
  if (seen) return seen;
  const { y, m } = parseISODate(today);
  const here = lastWorkingDay(y, m);
  if (here <= today) return here;
  return m === 1 ? lastWorkingDay(y - 1, 12) : lastWorkingDay(y, m - 1);
}

/** A card's last statement day on or before today, or null without one. */
export function lastStatementDay(
  statementDay: number | null | undefined,
  today: string,
): string | null {
  if (!statementDay) return null;
  const { y, m, d } = parseISODate(today);
  const on = (yy: number, mm: number) => {
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    return `${yy}-${pad(mm)}-${pad(Math.min(statementDay, last))}`;
  };
  const here = on(y, m);
  if (Number(here.slice(8)) <= d) return here;
  return m === 1 ? on(y - 1, 12) : on(y, m - 1);
}

export function guiltFree({
  cashflow,
  cards,
  today,
  floor,
  salaryOn,
  cameEarly = false,
}: {
  /** The bank less bills, EMIs and other things due now. */
  cashflow: number;
  cards: {
    statementDay?: number | null;
    /** Bills saved, by statement month ("yyyy-mm..."). */
    bills?: { month: string }[];
    alertSpends?: { day: string; amount: number }[];
  }[];
  today: string;
  floor: number | null | undefined;
  /** When the last salary landed. */
  salaryOn: string;
  cameEarly?: boolean;
}): GuiltFree {
  const payday = nextPayday(today, cameEarly);
  const days = Math.max(1, dayNumber(payday) - dayNumber(today));
  // Spends before a card's statement are on its bill (counted in Cashflow)
  // or paid already; spends before salary were last month's money. Until
  // that statement's bill is saved, its spends count here instead.
  const cardSince = cards.reduce((sum, c) => {
    const last = lastStatementDay(c.statementDay, today);
    const billed =
      !!last &&
      (c.bills ?? []).some((b) => b.month.slice(0, 7) === last.slice(0, 7));
    const statement = billed ? last : null;
    return (
      sum +
      (c.alertSpends ?? [])
        .filter(
          (s) =>
            s.day >= salaryOn &&
            s.day <= today &&
            (!statement || s.day > statement),
        )
        .reduce((x, s) => x + s.amount, 0)
    );
  }, 0);
  const kept = (floor || 0) * days;
  return {
    payday,
    days,
    floor: floor || null,
    kept,
    cardSince,
    left: cashflow - cardSince - kept,
  };
}
