import { describe, expect, it } from "vitest";
import type { BudgetSheet } from "@/lib/budget-sheet";
import {
  batchFor,
  findSalary,
  fixedCosts,
  payMonth,
  paydayState,
} from "@/lib/payday";

const row = (
  id: string,
  name: string,
  value: number,
  category: BudgetSheet["rows"][number]["category"] = "fixed",
) => ({ id, name, category, mode: "amount" as const, value, loanId: null });

// Shaped like the owner's budget: EMIs typed by hand as fixed rows.
const sheet: BudgetSheet = {
  version: 2,
  salary: 160000,
  emisByHand: true,
  excludedLoanIds: [],
  rows: [
    row("prompt-rent", "Rent", 23000),
    row("u", "Utilities and phone", 5000),
    row("emi-f800e7cc-c71c-4d8e-9bb4-85ebff73c187", "HDFC 2 EMI", 9913),
    row("x", "ICICI emi", 34058),
    row("food", "Eating out", 8000, "variable"),
    row("fun", "Personal", 20000, "personal"),
    row("rule-personal", "Free to spend", 100, "fixed"),
    row("zero", "Nothing", 0),
  ],
  saveLines: [
    { id: "s1", name: "Emergency fund", amount: 10000, goalId: null },
    { id: "s2", name: "Empty", amount: 0, goalId: null },
  ],
};

describe("fixed costs from Budget", () => {
  it("takes fixed lines and Save and invest, never EMIs or spending", () => {
    expect(fixedCosts(sheet)).toEqual([
      { label: "Rent", amount: 23000 },
      { label: "Utilities and phone", amount: 5000 },
      { label: "Emergency fund", amount: 10000 },
    ]);
  });
  it("is empty without a budget or between jobs", () => {
    expect(fixedCosts(null)).toEqual([]);
    expect(fixedCosts({ ...sheet, noSalary: true })).toEqual([]);
  });
});

describe("pay month", () => {
  it("salary from the 25th pays next month", () => {
    expect(payMonth("2026-12-24")).toBe("2026-12");
    expect(payMonth("2026-12-25")).toBe("2027-01");
    expect(payMonth("2026-11-30")).toBe("2026-12");
    expect(batchFor("2027-01")).toBe("fixed-2027-01");
  });
});

describe("salary from bank alerts", () => {
  const at = (d: string) => `${d}T06:00:00Z`;
  it("finds a big credit that isn't a fund, card or refund", () => {
    const credits = [
      {
        amount: 100000,
        party: "ICICI BANK LTD CREDIT CARD WITHDRAWAL AC",
        happened_at: at("2026-12-30"),
      },
      {
        amount: 189736,
        party: "DSP MUTUAL FUND REDEMPTION AC",
        happened_at: at("2026-12-30"),
      },
      { amount: 2000, party: "A FRIEND", happened_at: at("2026-12-31") },
      {
        amount: 158000,
        party: "EMPLOYER PVT LTD",
        happened_at: at("2026-12-31"),
      },
    ];
    expect(findSalary(credits, 160000, "2026-12-31")).toEqual({
      amount: 158000,
      on: "2026-12-31",
    });
    expect(findSalary(credits.slice(0, 3), 160000, "2026-12-31")).toBeNull();
  });
  it("only looks at the last 7 days", () => {
    const credits = [
      { amount: 160000, party: "EMPLOYER", happened_at: at("2026-12-01") },
    ];
    expect(findSalary(credits, 160000, "2026-12-07")).not.toBeNull();
    expect(findSalary(credits, 160000, "2026-12-08")).toBeNull();
  });
});

describe("what Status shows", () => {
  const base = {
    sheet,
    credits: [],
    batches: [],
    today: "2026-12-20",
    nowIso: "2026-12-20T10:00:00Z",
  };
  it("asks Got paid? for this month before the 25th", () => {
    const s = paydayState(base);
    expect(s).toMatchObject({
      kind: "add",
      month: "2026-12",
      total: 38000,
      salary: null,
    });
  });
  it("names the salary and the month it pays for", () => {
    const s = paydayState({
      ...base,
      today: "2026-12-31",
      nowIso: "2026-12-31T10:00:00Z",
      credits: [
        {
          amount: 160000,
          party: "EMPLOYER",
          happened_at: "2026-12-31T04:00:00Z",
        },
      ],
    });
    expect(s).toMatchObject({
      kind: "add",
      month: "2027-01",
      salary: { amount: 160000, on: "2026-12-31" },
    });
  });
  it("offers Undo for a day, then nothing once the month is added", () => {
    const batches = [
      {
        batch: "fixed-2026-12",
        created_at: "2026-12-20T09:00:00Z",
        amount: 23000,
      },
      {
        batch: "fixed-2026-12",
        created_at: "2026-12-20T09:00:00Z",
        amount: 15000,
      },
    ];
    expect(paydayState({ ...base, batches })).toEqual({
      kind: "undo",
      month: "2026-12",
      total: 38000,
      count: 2,
    });
    expect(
      paydayState({ ...base, batches, nowIso: "2026-12-21T09:30:00Z" }),
    ).toEqual({ kind: "none" });
  });
  it("is quiet without fixed costs", () => {
    expect(paydayState({ ...base, sheet: null })).toEqual({ kind: "none" });
  });
});
