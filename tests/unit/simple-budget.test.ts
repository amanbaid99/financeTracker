import { describe, expect, it } from "vitest";
import { readBudgetSheet } from "@/lib/budget-sheet";
import {
  budgetShares,
  budgetView,
  emisAsLines,
  equalSplit,
  readSimpleBudget,
  settle,
  toSheet,
  type SimpleBudget,
  sortLines,
  nextDueDate,
  ordinal,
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
  const b = (
    salary: number,
    fixed: SimpleBudget["fixed"],
    save: number,
  ): SimpleBudget => ({
    salary,
    fixed,
    save,
    lines: [],
    fundIds: [],
    emiOverrides: {},
  });

  it("splits salary by line type into whole percents that add up to 100", () => {
    const s = budgetShares(
      b(
        162000,
        [
          { id: "rent", name: "Rent", amount: 60000 },
          { id: "emi-x", name: "Car EMI", amount: 20000 },
          { id: "rd", name: "RD", amount: 5000, kind: "save" },
          { id: "gym", name: "Gym", amount: 2524, kind: "personal" },
        ],
        50000,
      ),
    );
    expect(s.map((x) => [x.key, x.amount, x.pct])).toEqual([
      ["expense", 60000, 37],
      ["emi", 20000, 12],
      ["save", 55000, 34],
      ["personal", 27000, 17],
    ]);
    // 33.3 each: the rounding still adds up to 100.
    const even = budgetShares(
      b(300, [{ id: "a", name: "A", amount: 100 }], 100),
    );
    expect(even.reduce((n, x) => n + x.pct, 0)).toBe(100);
  });

  it("follows the type you pick over the EMI default", () => {
    const s = budgetShares(
      b(
        100000,
        [{ id: "emi-x", name: "Phone", amount: 10000, kind: "expense" }],
        0,
      ),
    );
    expect(s.map((x) => x.amount)).toEqual([10000, 0, 0, 90000]);
  });

  it("shows Personal below zero when over", () => {
    expect(
      budgetShares(
        b(100000, [{ id: "a", name: "A", amount: 80000 }], 30000),
      ).map((x) => x.pct),
    ).toEqual([80, 0, 30, -10]);
  });

  it("is all zero with no salary", () => {
    expect(budgetShares(b(0, [], 0)).map((x) => x.pct)).toEqual([0, 0, 0, 0]);
  });

  it("keeps a line's type through the saved sheet", () => {
    const withKind = b(
      50000,
      [{ id: "rd", name: "RD", amount: 5000, kind: "save" }],
      10000,
    );
    expect(readSimpleBudget(toSheet(withKind)).fixed).toEqual(withKind.fixed);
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

describe("EMIs typed by hand (owner, 16 Dec 2026)", () => {
  it("turns each loan's EMI into a fixed line once, keeping your changes", () => {
    const edited = { ...sheet, emiOverrides: { [loans[1].id]: 9913 } };
    const b = emisAsLines(edited, loans);
    expect(b.emisByHand).toBe(true);
    expect(b.emiOverrides).toEqual({});
    expect(b.fixed.slice(-2)).toEqual([
      { id: `emi-${loans[0].id}`, name: "Loan 1 EMI", amount: 5102 },
      { id: `emi-${loans[1].id}`, name: "Loan 2 EMI", amount: 9913 },
    ]);
    // Personal doesn't move: the same money, now as lines.
    expect(budgetView(settle(b)).personal).toBe(
      budgetView(settle(edited, loans), loans).personal,
    );
    // Once converted, loans add nothing, even a new one.
    const renamed = {
      ...b,
      fixed: b.fixed
        .filter((f) => f.id !== `emi-${loans[0].id}`)
        .map((f) =>
          f.id === `emi-${loans[1].id}` ? { ...f, name: "Car" } : f,
        ),
    };
    const again = emisAsLines(renamed, [
      ...loans,
      { id: "00000000-0000-4000-8000-000000000003", name: "New", emi: 100 },
    ]);
    expect(again).toBe(renamed);
  });

  it("saves the switch, and the sheet stops adding loan EMIs", () => {
    const b = emisAsLines(sheet, loans);
    const saved = toSheet(b);
    expect(saved.emisByHand).toBe(true);
    const read = readBudgetSheet(saved, 0, loans)!;
    expect(read.rows.filter((r) => r.loanId)).toEqual([]);
    expect(read.rows.map((r) => r.name)).toContain("Loan 2 EMI");
    expect(readSimpleBudget(read).emisByHand).toBe(true);
  });
});

describe("Each month order", () => {
  it("puts EMIs, then expenses, then family, each largest first", () => {
    const lines = [
      { id: "a", name: "Rent", amount: 23000 },
      { id: "emi-x", name: "HDFC EMI", amount: 15015 },
      { id: "b", name: "Mom", amount: 10000, kind: "family" as const },
      { id: "c", name: "ICICI EMI", amount: 34000, kind: "emi" as const },
      { id: "d", name: "Phone", amount: 5000 },
      { id: "e", name: "RD", amount: 2000, kind: "save" as const },
      { id: "f", name: "Airpods", amount: 4509 },
    ];
    expect(sortLines(lines).map((l) => l.name)).toEqual([
      "ICICI EMI",
      "HDFC EMI",
      "Rent",
      "Phone",
      "Airpods",
      "Mom",
      "RD",
    ]);
  });
});

describe("due day", () => {
  it("finds the next due date from a day of the month", () => {
    expect(nextDueDate(5, "2027-01-02")).toBe("2027-01-05");
    expect(nextDueDate(2, "2027-01-02")).toBe("2027-01-02");
    expect(nextDueDate(1, "2027-01-02")).toBe("2027-02-01");
    expect(nextDueDate(31, "2027-02-10")).toBe("2027-02-28");
    expect(nextDueDate(10, "2027-12-20")).toBe("2028-01-10");
  });
  it("says 1st, 2nd, 3rd, 11th, 22nd", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "23rd",
      "31st",
    ]);
  });
  it("keeps the day through the saved sheet", () => {
    const b = readSimpleBudget(
      toSheet({
        salary: 100000,
        fixed: [{ id: "r", name: "Rent", amount: 23000, day: 5 }],
        save: 0,
        lines: [],
        fundIds: [],
        emiOverrides: {},
      }),
    );
    expect(b.fixed[0].day).toBe(5);
  });
});
