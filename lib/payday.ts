// Payday (owner, 20 Dec 2026): when salary comes in, one tap adds the
// month's fixed costs from Budget to To pay on Status, so Overall shows what's
// really free. Variable and personal spending stay out: they aren't single
// payments. EMIs stay out too: Status already has them from loans and card
// bills. Pure: callers pass today and the data.

import { rowAmount, type BudgetSheet } from "./budget-sheet";

export interface FixedCost {
  label: string;
  amount: number;
}

export interface BankCredit {
  amount: number;
  party: string | null;
  /** ISO timestamp. */
  happened_at: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );

/**
 * The month a salary pays for. Salary from the 25th on pays next month's
 * costs (rent for January is paid from December's salary); before the 25th,
 * this month's.
 */
export function payMonth(on: string): string {
  const [y, m, d] = on.split("-").map(Number);
  if (d < 25) return `${y}-${pad(m)}`;
  return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
}

/** "January" for "2027-01". */
export function monthName(month: string): string {
  return MONTHS[Number(month.slice(5, 7)) - 1];
}

/** The tag every To pay item from one payday shares, for repeats and Undo. */
export const batchFor = (month: string) => `fixed-${month}`;

const isEmi = (r: BudgetSheet["rows"][number]) =>
  !!r.loanId || r.id.startsWith("emi-") || /\bemi\b/i.test(r.name);

/**
 * What one payday adds: Budget's fixed lines (not EMIs, not the rows the
 * app fills in itself) and the Save and invest lines.
 */
export function fixedCosts(sheet: BudgetSheet | null): FixedCost[] {
  if (!sheet || sheet.noSalary) return [];
  const out: FixedCost[] = [];
  for (const r of sheet.rows) {
    if (r.category !== "fixed" || isEmi(r) || r.id.startsWith("rule-"))
      continue;
    const amount = rowAmount(r, sheet.salary);
    if (amount > 0) out.push({ label: r.name.slice(0, 60), amount });
  }
  for (const s of sheet.saveLines ?? [])
    if (s.amount > 0)
      out.push({ label: s.name.slice(0, 60), amount: s.amount });
  return out;
}

// Money in that's never salary: fund redemptions, card cash, refunds, your
// own transfers.
const NOT_SALARY =
  /mutual fund|redemption|credit card|withdrawal|refund|reversal|cashback|interest|self|own a\/?c/i;

/** IST date of an ISO timestamp. */
const istDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);

/**
 * The newest credit in the last 7 days that looks like salary: at least half
 * the Budget salary and not from a fund, card or refund. Null when none.
 */
export function findSalary(
  credits: BankCredit[],
  salary: number,
  today: string,
): { amount: number; on: string } | null {
  if (salary <= 0) return null;
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 6);
  const earliest = from.toISOString().slice(0, 10);
  const hit = credits
    .map((c) => ({ ...c, on: istDate(c.happened_at) }))
    .filter(
      (c) =>
        c.on >= earliest &&
        c.on <= today &&
        c.amount >= salary / 2 &&
        !NOT_SALARY.test(c.party ?? ""),
    )
    .sort((a, b) => b.happened_at.localeCompare(a.happened_at))[0];
  return hit ? { amount: hit.amount, on: hit.on } : null;
}

export type PaydayState =
  | { kind: "none" }
  | {
      kind: "add";
      month: string;
      costs: FixedCost[];
      total: number;
      salary: { amount: number; on: string } | null;
    }
  | { kind: "undo"; month: string; total: number; count: number };

/** Undo stays on Status for a day after adding. */
export const UNDO_HOURS = 24;

/**
 * What Status shows. `batches` are the payday batches already added, with
 * when; `nowIso` is the current time (only for the Undo window).
 */
export function paydayState({
  sheet,
  credits,
  batches,
  today,
  nowIso,
}: {
  sheet: BudgetSheet | null;
  credits: BankCredit[];
  batches: { batch: string; created_at: string; amount: number }[];
  today: string;
  nowIso: string;
}): PaydayState {
  // Just added: offer Undo, newest batch first.
  const newest = [...batches].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  )[0];
  if (
    newest &&
    new Date(nowIso).getTime() - new Date(newest.created_at).getTime() <
      UNDO_HOURS * 3600e3
  ) {
    const rows = batches.filter((b) => b.batch === newest.batch);
    return {
      kind: "undo",
      month: newest.batch.slice(6),
      total: rows.reduce((s, b) => s + b.amount, 0),
      count: rows.length,
    };
  }
  const costs = fixedCosts(sheet);
  if (!sheet || costs.length === 0) return { kind: "none" };
  const salary = findSalary(credits, sheet.salary, today);
  const month = payMonth(salary?.on ?? today);
  if (batches.some((b) => b.batch === batchFor(month))) return { kind: "none" };
  return {
    kind: "add",
    month,
    costs,
    total: costs.reduce((s, c) => s + c.amount, 0),
    salary,
  };
}
