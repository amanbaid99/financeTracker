// Salary month (owner, 24 Dec 2026): when the salary lands in the bank, one
// tap puts Budget's lines into Debit as To pay items, ticked off as
// they're paid: every line, EMIs included, and Personal as one bill. Budget
// has the same button for any time. Pure: callers pass today and the data.

import { budgetShares, lineKind, type SimpleBudget } from "./simple-budget";

export interface SalaryItem {
  label: string;
  amount: number;
}

export interface BankCredit {
  amount: number;
  party: string | null;
  /** ISO timestamp. */
  happened_at: string;
}

export interface SalaryCredit {
  amount: number;
  /** IST day. */
  on: string;
  party: string;
}

/** The tag every To pay item from one salary shares, for repeats and Undo. */
export const batchFor = (on: string) => `salary-${on.slice(0, 7)}`;

/**
 * What one salary month adds: every Budget line, EMIs included (owner, 24
 * Dec 2026, knowing EMIs from loans and cards also show on Status, so
 * they're counted twice), then Save and invest, then what's left for
 * Personal as one bill.
 */
export function salaryItems(b: SimpleBudget): SalaryItem[] {
  const out: SalaryItem[] = [];
  for (const f of b.fixed)
    if (f.amount > 0)
      out.push({ label: f.name.slice(0, 60), amount: f.amount });
  if (b.save > 0) out.push({ label: "Save and invest", amount: b.save });
  // Personal is what's left of the salary; lines marked Personal are
  // already in, so only the rest is added.
  const personal = budgetShares(b).find((p) => p.key === "personal")!.amount;
  const marked = b.fixed
    .filter((f) => lineKind(f) === "personal")
    .reduce((s, f) => s + f.amount, 0);
  if (personal - marked > 0)
    out.push({ label: "Personal", amount: personal - marked });
  return out;
}

// Money in that's never salary: fund redemptions, card cash, refunds.
const NOT_SALARY =
  /mutual fund|redemption|credit card|withdrawal|refund|reversal|cashback|interest/i;

/** IST date of an ISO timestamp. */
const istDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);

const same = (a: string | null, b: string) =>
  (a ?? "").trim().toLowerCase() === b.trim().toLowerCase();

/** How far back a salary still counts as "just came in". */
export const SALARY_DAYS = 10;

/**
 * The newest salary in the last 10 days. Once the owner has said who pays
 * it (`salaryFrom`), any amount from them counts: pay can be smaller some
 * months. Before that, a guess: at least half the Budget salary and not
 * from a fund, card or refund. `known` says which.
 */
export function findSalary(
  credits: BankCredit[],
  salaryFrom: string | null,
  budgetSalary: number,
  today: string,
): (SalaryCredit & { known: boolean }) | null {
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - (SALARY_DAYS - 1));
  const earliest = from.toISOString().slice(0, 10);
  const recent = credits
    .map((c) => ({ ...c, on: istDate(c.happened_at) }))
    .filter((c) => c.on >= earliest && c.on <= today && c.party)
    .sort((a, b) => b.happened_at.localeCompare(a.happened_at));
  const hit = salaryFrom
    ? recent.find((c) => same(c.party, salaryFrom))
    : budgetSalary > 0
      ? recent.find(
          (c) =>
            c.amount >= budgetSalary / 2 && !NOT_SALARY.test(c.party ?? ""),
        )
      : undefined;
  return hit
    ? { amount: hit.amount, on: hit.on, party: hit.party!, known: !!salaryFrom }
    : null;
}

/**
 * Every salary in `credits`, one date per month (the first that month), by
 * the same rule as findSalary: from whoever pays it once that's known, else
 * at least half the Budget salary and not a fund, card or refund. Oldest
 * first, yyyy-mm-dd in IST.
 */
export function salaryDates(
  credits: BankCredit[],
  salaryFrom: string | null,
  budgetSalary: number,
): string[] {
  const byMonth = new Map<string, string>();
  for (const c of credits) {
    const hit = salaryFrom
      ? same(c.party, salaryFrom)
      : budgetSalary > 0 &&
        !!c.party &&
        c.amount >= budgetSalary / 2 &&
        !NOT_SALARY.test(c.party);
    if (!hit) continue;
    const on = istDate(c.happened_at);
    const month = on.slice(0, 7);
    const had = byMonth.get(month);
    if (!had || on < had) byMonth.set(month, on);
  }
  return [...byMonth.values()].sort();
}

export type SalaryMonthState =
  | { kind: "none" }
  | {
      kind: "start";
      salary: SalaryCredit & { known: boolean };
      items: SalaryItem[];
      total: number;
    }
  | { kind: "undo"; batch: string; total: number; count: number };

/**
 * Undo shows right after starting (owner, 24 Dec 2026: it hides itself after
 * 10 seconds on screen), so it only comes back on a reload within a minute.
 */
export const UNDO_SECONDS = 60;

/**
 * What Status shows. `batches` are the salary months already started, with
 * when; `nowIso` is the current time (only for the Undo window).
 */
export function salaryMonthState({
  budget,
  credits,
  salaryFrom,
  skipped = null,
  batches,
  today,
  nowIso,
}: {
  budget: SimpleBudget;
  credits: BankCredit[];
  salaryFrom: string | null;
  /** The salary month the owner skipped (`salary-yyyy-mm`). */
  skipped?: string | null;
  batches: { batch: string; created_at: string; amount: number }[];
  today: string;
  nowIso: string;
}): SalaryMonthState {
  const newest = [...batches].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  )[0];
  if (
    newest &&
    new Date(nowIso).getTime() - new Date(newest.created_at).getTime() <
      UNDO_SECONDS * 1000
  ) {
    const rows = batches.filter((b) => b.batch === newest.batch);
    return {
      kind: "undo",
      batch: newest.batch,
      total: rows.reduce((s, b) => s + b.amount, 0),
      count: rows.length,
    };
  }
  const salary = findSalary(credits, salaryFrom, budget.salary, today);
  if (!salary) return { kind: "none" };
  if (
    skipped === batchFor(salary.on) ||
    batches.some((b) => b.batch === batchFor(salary.on))
  )
    return { kind: "none" };
  const items = salaryItems(budget);
  if (items.length === 0) return { kind: "none" };
  return {
    kind: "start",
    salary,
    items,
    total: items.reduce((s, i) => s + i.amount, 0),
  };
}
