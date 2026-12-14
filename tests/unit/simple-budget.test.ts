import { describe, expect, it } from "vitest";
import { readBudgetSheet } from "@/lib/budget-sheet";
import {
  budgetShares,
  budgetView,
  equalSplit,
  fillFromGoals,
  readSimpleBudget,
  settle,
  toSheet,
  type SimpleBudget,
} from "@/lib/simple-budget";

const f1 = "00000000-0000-4000-8000-0000000000f1";
const f2 = "00000000-0000-4000-8000-0000000000f2";
const g1 = "00000000-0000-4000-8000-0000000000a1";
const loans = [
  { id: "00000000-0000-4000-8000-000000000001", name: "Loan 1", emi: 5102 },
  { id: "00000000-0000-4000-8000-000000000002", name: "Loan 2", emi: 14913 },
];
// The owner's sheet, anonymised: salary, fixed costs, Save and invest lines.
const sheet: SimpleBudget = {
  salary: 160000,
  fixed: [
    { id: "home", name: "Home", amount: 25000 },
    { id: "rent", name: "Rent", amount: 23000 },
    { id: "util", name: "Utilities", amount: 5000 },
  ],
  save: 66000,
  lines: [
    { id: "l1", name: "Emergency", amount: 30000, goalId: g1 },
    { id: "l2", name: "Travel", amount: 10000, goalId: null },
    { id: "l3", name: "US stocks", amount: 5000, goalId: null },
    { id: "l4", name: "Gold", amount: 5000, goalId: null },
    { id: "l5", name: "NPS", amount: 1000, goalId: null },
  ],
  fundIds: [f1, f2],
  emiOverrides: {},
};

describe("simple budget", () => {
  it("works like the sheet: Personal is the rest, mutual funds the rest of Save and invest", () => {
    const v = budgetView(sheet, loans);
    expect(v.emiTotal).toBe(20015);
    expect(v.personal).toBe(20985);
    expect(v.mutualFunds).toBe(15000);
    expect(v.funds).toEqual([
      { id: f1, amount: 7500 },
      { id: f2, amount: 7500 },
    ]);
  });

  it("shows over-budget amounts as negative", () => {
    const v = budgetView(
      {
        ...sheet,
        save: 100000,
        lines: [{ id: "x", name: "X", amount: 120000, goalId: null }],
      },
      loans,
    );
    expect(v.personal).toBeLessThan(0);
    expect(v.mutualFunds).toBe(-20000);
    expect(v.funds.every((f) => f.amount === 0)).toBe(true);
  });

  it("splits equally in whole rupees, the last fund taking the rest", () => {
    expect(equalSplit(10000, 3)).toEqual([3333, 3333, 3334]);
    expect(equalSplit(0, 2)).toEqual([0, 0]);
    expect(equalSplit(500, 0)).toEqual([]);
  });

  it("round-trips through the saved sheet, with EMIs added from loans", () => {
    const read = readBudgetSheet(toSheet(sheet), 0, loans)!;
    expect(read.rows.filter((r) => r.loanId).map((r) => r.value)).toEqual([
      5102, 14913,
    ]);
    expect(read.rows.find((r) => r.id === "rule-personal")?.value).toBe(20985);
    expect(readSimpleBudget(read)).toEqual(sheet);
  });

  it("reads an older saved budget: its fixed rows and Save and invest carry over", () => {
    const old = readBudgetSheet(
      {
        version: 2,
        salary: 160000,
        standalone: true,
        excludedLoanIds: [],
        rules: {
          future: { mode: "amount", value: 65000 },
          savings: { mode: "amount", value: 0 },
          investing: { mode: "amount", value: 0 },
        },
        rows: [
          {
            id: "rent",
            name: "Rent",
            category: "fixed",
            mode: "amount",
            value: 23000,
            loanId: null,
          },
          {
            id: "rule-savings",
            name: "Save & invest",
            category: "savings",
            mode: "amount",
            value: 65000,
            loanId: null,
          },
        ],
      },
      0,
      loans,
    );
    expect(readSimpleBudget(old)).toEqual({
      salary: 160000,
      fixed: [{ id: "rent", name: "Rent", amount: 23000 }],
      save: 65000,
      lines: [],
      fundIds: [],
      emiOverrides: {},
    });
  });

  it("uses an EMI you changed, in the view and in the saved sheet", () => {
    const edited = { ...sheet, emiOverrides: { [loans[1].id]: 9913 } };
    const v = budgetView(edited, loans);
    expect(v.emiTotal).toBe(15015);
    expect(v.personal).toBe(25985);
    const read = readBudgetSheet(toSheet(edited), 0, loans)!;
    expect(read.rows.filter((r) => r.loanId).map((r) => r.value)).toEqual([
      5102, 9913,
    ]);
    expect(readSimpleBudget(read)).toEqual(edited);
  });
});

describe("budget shares", () => {
  it("splits salary into whole percents that add up to 100", () => {
    const s = budgetShares(162000, 87524, 50000);
    expect(s.map((x) => [x.key, x.amount, x.pct])).toEqual([
      ["expenses", 87524, 54],
      ["save", 50000, 31],
      ["personal", 24476, 15],
    ]);
    // 33.3 each: the rounding still adds up to 100.
    expect(budgetShares(300, 100, 100).reduce((n, x) => n + x.pct, 0)).toBe(
      100,
    );
  });

  it("shows Personal below zero when over", () => {
    expect(budgetShares(100000, 80000, 30000).map((x) => x.pct)).toEqual([
      80, 30, -10,
    ]);
  });

  it("is all zero with no salary", () => {
    expect(budgetShares(0, 0, 0).map((x) => x.pct)).toEqual([0, 0, 0]);
  });
});

describe("fill Save and invest from goals", () => {
  const ga = "00000000-0000-4000-8000-0000000000a1";
  const gb = "00000000-0000-4000-8000-0000000000b2";
  const gc = "00000000-0000-4000-8000-0000000000c3";
  const base: SimpleBudget = {
    salary: 100000,
    fixed: [],
    save: 0,
    lines: [
      { id: "gold", name: "Gold", amount: 5000, goalId: null },
      { id: "em", name: "Emergency", amount: 1000, goalId: ga },
      { id: "us", name: "US stocks", amount: 5000, goalId: null },
    ],
    fundIds: [],
    emiOverrides: {},
  };
  const goals = [
    { id: ga, name: "Emergency fund", required: 20000 },
    { id: gb, name: "Travel", required: 15000 },
    { id: gc, name: "Car", required: 30000 },
  ];

  it("gives each goal all it needs in order, then the other lines", () => {
    const b = fillFromGoals(base, 45000, goals);
    expect(b.save).toBe(45000);
    expect(b.lines.map((l) => [l.name, l.amount, l.goalId])).toEqual([
      ["Emergency", 20000, ga],
      ["Travel", 15000, gb],
      ["Car", 10000, gc],
      ["Gold", 0, null],
      ["US stocks", 0, null],
    ]);
    expect(budgetView(b, []).mutualFunds).toBe(0);
  });

  it("keeps other lines and leaves the rest for mutual funds", () => {
    const b = fillFromGoals(base, 72000, goals);
    expect(b.lines.map((l) => l.amount)).toEqual([
      20000, 15000, 30000, 5000, 2000,
    ]);
    expect(budgetView(b, []).mutualFunds).toBe(0);
    const more = fillFromGoals(base, 90000, goals);
    expect(budgetView(more, []).mutualFunds).toBe(15000);
  });

  it("adds no line for a goal it can't reach", () => {
    const b = fillFromGoals(base, 20000, goals);
    expect(b.lines.map((l) => l.name)).toEqual([
      "Emergency",
      "Gold",
      "US stocks",
    ]);
  });
});

describe("Personal stays put, Save and invest takes the rest", () => {
  const emi = [
    { id: "00000000-0000-4000-8000-000000000009", name: "Car", emi: 7700 },
  ];
  const base: SimpleBudget = {
    salary: 70000,
    fixed: [{ id: "rent", name: "Rent", amount: 40000 }],
    save: 0,
    lines: [],
    fundIds: [],
    emiOverrides: {},
    personal: 20000,
  };

  it("sends a raise to Save and invest, not Personal", () => {
    const before = settle(base, emi);
    expect(before.save).toBe(2300);
    expect(budgetView(before, emi).personal).toBe(20000);
    const after = settle({ ...before, salary: 77000 }, emi);
    expect(after.save).toBe(9300);
    expect(budgetView(after, emi).personal).toBe(20000);
  });

  it("works Personal out from Save and invest on an older budget", () => {
    const old = { ...base, personal: undefined, save: 5000 };
    const b = settle(old, emi);
    expect(b.personal).toBe(17300);
    expect(b.save).toBe(5000);
  });

  it("never takes Save and invest below zero", () => {
    expect(settle({ ...base, salary: 60000 }, emi).save).toBe(0);
  });

  it("keeps Personal through a save and a read", () => {
    const b = settle(base, emi);
    expect(readSimpleBudget(toSheet(b)).personal).toBe(20000);
  });
});
