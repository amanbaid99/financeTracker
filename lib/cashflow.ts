// Cashflow till salary (owner, 29 Dec 2026): is what's in the bank enough
// for everything that goes out on its own before the next salary? Card
// bills, loan EMIs, SIPs and Budget lines with a day (rent on the 1st).
// The rest of Budget is paid from the salary once it lands. Pure: callers
// pass today.

import { addMonths } from "./dates";
import { loanView, type Loan } from "./loans";
import type { Payable } from "./money-status";

/** SIPs debit in the first week (owner, 29 Dec 2026). */
export const DEFAULT_SIP_DAY = 5;

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 0)).getUTCDate();
const iso = (y: number, m: number, d: number) =>
  `${y}-${pad(m)}-${pad(Math.min(d, lastDay(y, m)))}`;
const weekday = (s: string) => new Date(`${s}T00:00:00Z`).getUTCDay();

/** The last Monday to Friday of a month (the owner's salary day). */
export function lastWorkingDay(y: number, m: number): string {
  let d = lastDay(y, m);
  while ([0, 6].includes(weekday(iso(y, m, d)))) d -= 1;
  return iso(y, m, d);
}

/**
 * The next salary: this month's last working day, or next month's once it
 * has come (on the day itself it counts as landed).
 */
export function nextSalary(today: string): string {
  const [y, m] = today.split("-").map(Number);
  const here = lastWorkingDay(y, m);
  if (today < here) return here;
  const [ny, nm] = addMonths(`${y}-${pad(m)}-01`, 1)
    .split("-")
    .map(Number);
  return lastWorkingDay(ny, nm);
}

/** The next date on `day` of the month, from today on. */
export function nextOn(today: string, day: number): string {
  const [y, m] = today.split("-").map(Number);
  const here = iso(y, m, day);
  if (here >= today) return here;
  const [ny, nm] = addMonths(`${y}-${pad(m)}-01`, 1)
    .split("-")
    .map(Number);
  return iso(ny, nm, day);
}

export interface CashflowRow {
  key: string;
  name: string;
  /** "Card bill", "EMI", "SIPs", "From Budget", "To pay". */
  detail: string;
  date: string | null;
  amount: number;
}

export interface Cashflow {
  salaryOn: string;
  rows: CashflowRow[];
  /** Everything going out before the salary. */
  out: number;
  /** In the bank after all of it: negative means short. */
  left: number;
}

export function cashflowTillSalary({
  bank,
  payables,
  loans,
  budgetLines = [],
  sips = 0,
  sipDay,
  sipStart,
  today,
}: {
  bank: number;
  /** From the Status page: card bills and things to pay. */
  payables: Payable[];
  loans: Loan[];
  /** Budget lines with the day they go out (rent on the 1st). */
  budgetLines?: { id: string; name: string; amount: number; day: number }[];
  /** Save and invest a month, debited on `sipDay`. */
  sips?: number;
  sipDay?: number;
  /** SIPs don't go out before this date. */
  sipStart?: string;
  today: string;
}): Cashflow {
  const salaryOn = nextSalary(today);
  const before = (d: string | null) => d === null || d < salaryOn;
  const rows: CashflowRow[] = [];
  // Card bills and things you typed to pay (a bill with no due date counts).
  for (const p of payables)
    if (p.kind !== "emi" && before(p.due))
      rows.push({
        key: p.key,
        name: p.name,
        detail: p.kind === "bill" ? "Card bill" : "To pay",
        date: p.due,
        amount: p.amount,
      });
  // Loan EMIs from the bank (a card's EMI is in its bill).
  for (const l of loans) {
    if (l.cardId) continue;
    const next = loanView(l, today).next;
    if (next && next.date >= today && before(next.date))
      rows.push({
        key: `emi-${l.id}`,
        name: l.name,
        detail: "EMI",
        date: next.date,
        amount: next.amount,
      });
  }
  for (const b of budgetLines) {
    const date = nextOn(today, b.day);
    if (b.amount > 0 && before(date))
      rows.push({
        key: `line-${b.id}`,
        name: b.name,
        detail: "From Budget",
        date,
        amount: b.amount,
      });
  }
  if (sips > 0 && sipDay) {
    const from = sipStart && sipStart > today ? sipStart : today;
    const date = nextOn(from, sipDay);
    if (before(date))
      rows.push({
        key: "sips",
        name: "SIPs",
        detail: "SIPs",
        date,
        amount: sips,
      });
  }
  rows.sort(
    (a, b) =>
      (a.date ?? "0000").localeCompare(b.date ?? "0000") || b.amount - a.amount,
  );
  const out = rows.reduce((s, r) => s + r.amount, 0);
  return { salaryOn, rows, out, left: bank - out };
}
