// The Budget page, like the owner's sheet:
//   Salary, minus fixed costs, minus loan EMIs (from your loans), minus Save
//   and invest; what's left is Personal.
//   Save and invest is a list of fixed lines (each can be for a goal); what's
//   left of it goes to mutual funds, split equally across the funds you pick.
// Stored in the existing budget sheet (version 2), so everything that reads
// fixed costs and EMIs from it keeps working. Pure.

import { isRuleRow, rowAmount, type BudgetSheet } from "./budget-sheet";

/**
 * What a line in Each month is (owner, 21 Dec 2026): a cost, an EMI, money
 * put away (an RD, a premium) or personal spending. It only changes where
 * the line counts in the salary bar; every line still comes off the salary.
 */
export const LINE_KINDS = [
  "expense",
  "emi",
  "save",
  "personal",
  "family",
] as const;
export type LineKind = (typeof LINE_KINDS)[number];

export interface FixedLine {
  id: string;
  name: string;
  amount: number;
  /** Not set: an EMI line from a loan (`emi-…`) is an EMI, others a cost. */
  kind?: LineKind;
  /**
   * Day of the month it's due, 1 to 31 (owner, 2 Jan 2027). Adding it to
   * Debit fills the next due date, so Debit sorts it.
   */
  day?: number;
}

/** 1st, 2nd, 3rd, 4th … 31st. */
export function ordinal(n: number): string {
  const t = n % 100;
  const s =
    t >= 11 && t <= 13
      ? "th"
      : n % 10 === 1
        ? "st"
        : n % 10 === 2
          ? "nd"
          : n % 10 === 3
            ? "rd"
            : "th";
  return `${n}${s}`;
}

/**
 * The next date a monthly line falls due, yyyy-mm-dd: this month when the
 * day is today or later, else next month. Short months use their last day.
 */
export function nextDueDate(day: number, today: string): string {
  let y = Number(today.slice(0, 4));
  let m = Number(today.slice(5, 7));
  const last = (yy: number, mm: number) =>
    new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  if (Math.min(day, last(y, m)) < Number(today.slice(8, 10))) {
    m += 1;
    if (m === 13) {
      m = 1;
      y += 1;
    }
  }
  const d = Math.min(day, last(y, m));
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** A line's type, with the default for lines saved before types existed. */
export function lineKind(f: Pick<FixedLine, "id" | "kind">): LineKind {
  return f.kind ?? (f.id.startsWith("emi-") ? "emi" : "expense");
}

/**
 * Each month, sorted on its own (owner, 2 Jan 2027): EMIs, then expenses,
 * each largest first, then family. Lines marked Save or Personal follow.
 * Same amounts keep the order they were added in.
 */
export const LINE_ORDER: LineKind[] = [
  "emi",
  "expense",
  "family",
  "save",
  "personal",
];
export function sortLines<T extends Pick<FixedLine, "id" | "kind" | "amount">>(
  lines: T[],
): T[] {
  return lines
    .map((l, i) => ({ l, i }))
    .sort(
      (a, b) =>
        LINE_ORDER.indexOf(lineKind(a.l)) - LINE_ORDER.indexOf(lineKind(b.l)) ||
        b.l.amount - a.l.amount ||
        a.i - b.i,
    )
    .map((x) => x.l);
}
export interface SaveLine {
  id: string;
  name: string;
  amount: number;
  goalId: string | null;
  /**
   * The holding this amount is for. Lines with one are amounts you set by
   * hand under a goal (lib/save-split.ts); older lines without one aren't
   * shown and are dropped on the next save.
   */
  holdingId?: string | null;
  /** An amount you set on a goal that has no holding yet. */
  wholeGoal?: boolean;
}
export interface SimpleBudget {
  salary: number;
  fixed: FixedLine[];
  /** Save and invest, a month. */
  save: number;
  lines: SaveLine[];
  fundIds: string[];
  /** EMIs you changed by hand, by loan id. */
  emiOverrides: Record<string, number>;
  /**
   * Personal spending you set, a month (owner, 14 Dec 2026). It stays put;
   * Save and invest is what's left. Older budgets don't have it: it's worked
   * out from their Save and invest.
   */
  personal?: number;
  /**
   * EMIs are fixed lines you edit, rename and delete like any other (owner,
   * 16 Dec 2026). Loans no longer add theirs. Older budgets get their loan
   * EMIs as lines once (`emisAsLines`), saved with the next change.
   */
  emisByHand?: boolean;
  /** The yearly SIP review month, 1 to 12 (owner, 29 Dec 2026). */
  reviewMonth?: number;
  /** When your SIPs start, yyyy-mm-dd (owner, 29 Dec 2026). */
  sipStart?: string;
  /**
   * The least you need a day for meals and travel (owner, 30 Dec 2026).
   * Status flags it when what's free a day until salary drops below this.
   */
  dailyFloor?: number;
}
export interface Emi {
  id: string;
  name: string;
  emi: number;
}

/** The simple budget inside a saved (or new) sheet. */
export function readSimpleBudget(sheet: BudgetSheet | null): SimpleBudget {
  if (!sheet)
    return {
      salary: 0,
      fixed: [],
      save: 0,
      lines: [],
      fundIds: [],
      emiOverrides: {},
    };
  const own = sheet.rows.filter((r) => !r.loanId && !isRuleRow(r));
  const saving = (c: string) => c === "savings" || c === "investing";
  const save = sheet.rules?.future
    ? sheet.rules.future.mode === "amount"
      ? sheet.rules.future.value
      : Math.round((sheet.salary * sheet.rules.future.value) / 100)
    : sheet.rows
        .filter((r) => saving(r.category))
        .reduce((s, r) => s + rowAmount(r, sheet.salary), 0);
  return {
    salary: sheet.noSalary ? 0 : sheet.salary,
    fixed: own
      .filter((r) => !saving(r.category))
      .map((r) => ({
        id: r.id,
        name: r.name,
        amount: rowAmount(r, sheet.salary),
        ...(r.kind ? { kind: r.kind } : {}),
        ...(r.day ? { day: r.day } : {}),
      })),
    save,
    lines: (sheet.saveLines ?? []).map((l) => ({ ...l })),
    fundIds: [...(sheet.mfFundIds ?? [])],
    emiOverrides: { ...(sheet.emiOverrides ?? {}) },
    ...(sheet.personal !== undefined ? { personal: sheet.personal } : {}),
    ...(sheet.emisByHand ? { emisByHand: true } : {}),
    ...(sheet.reviewMonth ? { reviewMonth: sheet.reviewMonth } : {}),
    ...(sheet.sipStart ? { sipStart: sheet.sipStart } : {}),
    ...(sheet.dailyFloor ? { dailyFloor: sheet.dailyFloor } : {}),
  };
}

/**
 * A budget from before EMIs were typed by hand: each loan's EMI (or the
 * amount you changed it to) becomes a fixed line with the same name, so
 * nothing moves. Budgets already converted are returned as they are.
 */
export function emisAsLines(b: SimpleBudget, emis: Emi[]): SimpleBudget {
  if (b.emisByHand) return b;
  const lines = budgetEmis(b, emis)
    .filter((e) => e.amount > 0 && !b.fixed.some((f) => f.id === `emi-${e.id}`))
    .map((e) => ({
      id: `emi-${e.id}`,
      name: `${e.name} EMI`.slice(0, 80),
      amount: e.amount,
    }));
  return {
    ...b,
    fixed: [...b.fixed, ...lines],
    emiOverrides: {},
    emisByHand: true,
  };
}

/** What gets saved: fixed rows only; EMIs are added from your loans on read. */
export function toSheet(b: SimpleBudget): BudgetSheet {
  return {
    version: 2,
    salary: b.salary,
    rows: b.fixed.map((f) => ({
      id: f.id,
      name: f.name,
      category: "fixed" as const,
      mode: "amount" as const,
      value: f.amount,
      loanId: null,
      ...(f.kind ? { kind: f.kind } : {}),
      ...(f.day ? { day: f.day } : {}),
    })),
    excludedLoanIds: [],
    rules: {
      savings: { mode: "amount", value: 0 },
      investing: { mode: "amount", value: 0 },
      future: { mode: "amount", value: b.save },
    },
    standalone: false,
    sipsIncluded: false,
    saveLines: b.lines,
    mfFundIds: b.fundIds,
    emiOverrides: b.emiOverrides,
    ...(b.personal !== undefined ? { personal: b.personal } : {}),
    ...(b.emisByHand ? { emisByHand: true } : {}),
    ...(b.reviewMonth ? { reviewMonth: b.reviewMonth } : {}),
    ...(b.sipStart ? { sipStart: b.sipStart } : {}),
    ...(b.dailyFloor ? { dailyFloor: b.dailyFloor } : {}),
  };
}

/**
 * Personal stays what you set; Save and invest takes the rest of the salary
 * after fixed costs and EMIs. So a raise goes to Save and invest, not to
 * Personal. Save and invest never goes below zero. With no Personal set
 * yet, it's worked out from the current Save and invest.
 */
export function settle(b: SimpleBudget, emis: Emi[] = []): SimpleBudget {
  const fixed = b.fixed.reduce((s, f) => s + f.amount, 0);
  const emi = budgetEmis(b, emis).reduce((s, e) => s + e.amount, 0);
  const free = b.salary - fixed - emi;
  const personal = b.personal ?? free - b.save;
  return { ...b, personal, save: Math.max(0, free - personal) };
}

/** `total` in whole rupees across `n` funds; the last takes the remainder. */
export function equalSplit(total: number, n: number): number[] {
  if (n <= 0 || total <= 0) return Array(Math.max(0, n)).fill(0);
  const each = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) =>
    i === n - 1 ? total - each * (n - 1) : each,
  );
}

/** Each loan's EMI for the budget: yours if you changed it, else the loan's. */
export function budgetEmis(b: SimpleBudget, emis: Emi[]) {
  return emis.map((e) => ({
    ...e,
    amount: b.emiOverrides[e.id] ?? e.emi,
    edited: e.id in b.emiOverrides,
  }));
}

export function budgetView(b: SimpleBudget, emis: Emi[] = []) {
  const fixedTotal = b.fixed.reduce((s, f) => s + f.amount, 0);
  const emiTotal = budgetEmis(b, emis).reduce((s, e) => s + e.amount, 0);
  const personal = b.salary - fixedTotal - emiTotal - b.save;
  const linesTotal = b.lines.reduce((s, l) => s + l.amount, 0);
  /** What's left of Save and invest for mutual funds; negative is over. */
  const mutualFunds = b.save - linesTotal;
  const split = equalSplit(Math.max(0, mutualFunds), b.fundIds.length);
  return {
    fixedTotal,
    emiTotal,
    personal,
    linesTotal,
    mutualFunds,
    funds: b.fundIds.map((id, i) => ({ id, amount: split[i] })),
  };
}

export interface BudgetShare {
  key: LineKind;
  amount: number;
  /** Whole percent of salary; the four add up to 100 when nothing's over. */
  pct: number;
}

/**
 * Where the salary goes, by type: expenses, EMIs, Save and invest (plus
 * lines marked as saving) and Personal (what's left, plus lines marked
 * personal), as whole percents of salary. Rounded so they add up to 100
 * (largest remainder). Over budget, Personal is negative and the percents
 * are plain rounding.
 */
export function budgetShares(b: SimpleBudget): BudgetShare[] {
  const sum = (k: LineKind) =>
    b.fixed.reduce((s, f) => s + (lineKind(f) === k ? f.amount : 0), 0);
  // Family (money sent home, owner 2 Jan 2027) counts with expenses.
  const expenses = sum("expense") + sum("family");
  const emi = sum("emi");
  const save = b.save + sum("save");
  const personal = b.salary - expenses - emi - save;
  const parts: { key: LineKind; amount: number }[] = [
    { key: "expense", amount: expenses },
    { key: "emi", amount: emi },
    { key: "save", amount: save },
    { key: "personal", amount: personal },
  ];
  if (b.salary <= 0) return parts.map((p) => ({ ...p, pct: 0 }));
  const raw = parts.map((p) => (p.amount / b.salary) * 100);
  if (parts.some((p) => p.amount < 0))
    return parts.map((p, i) => ({ ...p, pct: Math.round(raw[i]) }));
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((s, n) => s + n, 0);
  const order = raw
    .map((r, i) => ({ i, rest: r - Math.floor(r) }))
    .sort((a, b) => b.rest - a.rest);
  for (const { i } of order) {
    if (left <= 0) break;
    pct[i] += 1;
    left -= 1;
  }
  return parts.map((p, i) => ({ ...p, pct: pct[i] }));
}
