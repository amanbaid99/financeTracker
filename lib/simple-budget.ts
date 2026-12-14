// The Budget page, like the owner's sheet:
//   Salary, minus fixed costs, minus loan EMIs (from your loans), minus Save
//   and invest; what's left is Personal.
//   Save and invest is a list of fixed lines (each can be for a goal); what's
//   left of it goes to mutual funds, split equally across the funds you pick.
// Stored in the existing budget sheet (version 2), so everything that reads
// fixed costs and EMIs from it keeps working. Pure.

import { isRuleRow, rowAmount, type BudgetSheet } from "./budget-sheet";

export interface FixedLine {
  id: string;
  name: string;
  amount: number;
}
export interface SaveLine {
  id: string;
  name: string;
  amount: number;
  goalId: string | null;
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
      })),
    save,
    lines: (sheet.saveLines ?? []).map((l) => ({ ...l })),
    fundIds: [...(sheet.mfFundIds ?? [])],
    emiOverrides: { ...(sheet.emiOverrides ?? {}) },
    ...(sheet.personal !== undefined ? { personal: sheet.personal } : {}),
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
  };
}

/**
 * Personal stays what you set; Save and invest takes the rest of the salary
 * after fixed costs and EMIs. So a raise goes to Save and invest, not to
 * Personal. Save and invest never goes below zero. With no Personal set
 * yet, it's worked out from the current Save and invest.
 */
export function settle(b: SimpleBudget, emis: Emi[]): SimpleBudget {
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

export function budgetView(b: SimpleBudget, emis: Emi[]) {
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
  key: "expenses" | "save" | "personal";
  amount: number;
  /** Whole percent of salary; the three add up to 100 when nothing's over. */
  pct: number;
}

/**
 * Where the salary goes: all expenses (fixed costs and EMIs), Save and
 * invest, and Personal (what's left), as whole percents of salary. Rounded
 * so they add up to 100 (largest remainder). Over budget, Personal is
 * negative and the percents are plain rounding.
 */
export function budgetShares(
  salary: number,
  expenses: number,
  save: number,
): BudgetShare[] {
  const personal = salary - expenses - save;
  const parts = [
    { key: "expenses" as const, amount: expenses },
    { key: "save" as const, amount: save },
    { key: "personal" as const, amount: personal },
  ];
  if (salary <= 0) return parts.map((p) => ({ ...p, pct: 0 }));
  const raw = parts.map((p) => (p.amount / salary) * 100);
  if (personal < 0 || expenses < 0 || save < 0)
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

/** A goal's monthly need, in the order the Goals page shows them. */
export interface GoalFill {
  id: string;
  name: string;
  /** Required a month. */
  required: number;
}

/**
 * Fills Save and invest from your goals (owner, 14 Dec 2026): `amount` goes
 * to each goal in turn, in the Goals order, up to what it needs a month;
 * then to your other lines, up to what they had; the rest is left for
 * mutual funds. Goal lines come first. A goal with no line gets one, named
 * after the goal. Nothing is saved here: the sheet shows it first.
 */
export function fillFromGoals(
  b: SimpleBudget,
  amount: number,
  goals: GoalFill[],
): SimpleBudget {
  let left = Math.max(0, amount);
  const take = (want: number) => {
    const n = Math.min(Math.max(0, want), left);
    left -= n;
    return n;
  };
  const ids = new Set(goals.map((g) => g.id));
  const goalLines: SaveLine[] = goals.flatMap((g) => {
    const mine = b.lines.filter((l) => l.goalId === g.id);
    const amountFor = take(g.required);
    const first = mine[0] ?? {
      id: `goal-${g.id}`,
      name: g.name.slice(0, 60),
      goalId: g.id,
    };
    if (!mine.length && amountFor === 0) return [];
    // A goal with two lines keeps them; the first gets the money.
    return [
      { ...first, amount: amountFor },
      ...mine.slice(1).map((l) => ({ ...l, amount: 0 })),
    ];
  });
  const others = b.lines
    .filter((l) => !l.goalId || !ids.has(l.goalId))
    .map((l) => ({ ...l, amount: take(l.amount) }));
  return { ...b, save: Math.max(0, amount), lines: [...goalLines, ...others] };
}
