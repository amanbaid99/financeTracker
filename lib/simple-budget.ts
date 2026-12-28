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
export const LINE_KINDS = ["expense", "emi", "save", "personal"] as const;
export type LineKind = (typeof LINE_KINDS)[number];

export interface FixedLine {
  id: string;
  name: string;
  amount: number;
  /** Not set: an EMI line from a loan (`emi-…`) is an EMI, others a cost. */
  kind?: LineKind;
}

/** A line's type, with the default for lines saved before types existed. */
export function lineKind(f: Pick<FixedLine, "id" | "kind">): LineKind {
  return f.kind ?? (f.id.startsWith("emi-") ? "emi" : "expense");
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
  /**
   * An item in Save and invest (owner, 28 Dec 2026): one of your holdings
   * (`holdingId`) or a name you typed, with the amount you set. No goal.
   */
  item?: boolean;
  /** Savings or investments, for the bar above the items. */
  saveKind?: "savings" | "investments";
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
  /**
   * Save and invest is a list of items you set by hand (owner, 28 Dec
   * 2026), not split by goal. Older budgets get today's split as items once
   * (`itemsFromGoals`), saved with the next change.
   */
  itemsByHand?: boolean;
  /** Holdings you removed from Save and invest; the rest always show. */
  hiddenHoldings?: string[];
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
      })),
    save,
    lines: (sheet.saveLines ?? []).map((l) => ({ ...l })),
    fundIds: [...(sheet.mfFundIds ?? [])],
    emiOverrides: { ...(sheet.emiOverrides ?? {}) },
    ...(sheet.personal !== undefined ? { personal: sheet.personal } : {}),
    ...(sheet.emisByHand ? { emisByHand: true } : {}),
    ...(sheet.itemsByHand ? { itemsByHand: true } : {}),
    ...(sheet.hiddenHoldings?.length
      ? { hiddenHoldings: [...sheet.hiddenHoldings] }
      : {}),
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
    ...(b.itemsByHand ? { itemsByHand: true } : {}),
    ...(b.hiddenHoldings?.length ? { hiddenHoldings: b.hiddenHoldings } : {}),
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

/** Save and invest items, and what's not given out yet (negative: over). */
export function saveItems(b: SimpleBudget) {
  const items = b.lines.filter((l) => l.item);
  const given = items.reduce((s, l) => s + l.amount, 0);
  const savings = items
    .filter((l) => l.saveKind === "savings")
    .reduce((s, l) => s + l.amount, 0);
  return {
    items,
    given,
    left: b.save - given,
    savings,
    investments: given - savings,
    savingsPct: given > 0 ? Math.round((savings / given) * 100) : 0,
  };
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
  const expenses = sum("expense");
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
