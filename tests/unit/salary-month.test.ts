import { describe, expect, it } from "vitest";
import {
  batchFor,
  findSalary,
  salaryItems,
  salaryMonthState,
} from "@/lib/salary-month";
import type { SimpleBudget } from "@/lib/simple-budget";

const budget: SimpleBudget = {
  salary: 180000,
  fixed: [
    { id: "rent", name: "Rent", amount: 25000 },
    { id: "emi-loan1", name: "Car EMI", amount: 12000 }, // from a loan
    { id: "phone-emi", name: "Phone EMI", amount: 3000, kind: "emi" },
    { id: "rd", name: "RD", amount: 5000, kind: "save" },
    { id: "fun", name: "Eating out", amount: 8000, kind: "personal" },
    { id: "zero", name: "Gym", amount: 0 },
  ],
  save: 40000,
  lines: [],
  fundIds: [],
  emiOverrides: {},
  emisByHand: true,
};

const credit = (amount: number, party: string, at: string) => ({
  amount,
  party,
  happened_at: at,
});
const credits = [
  credit(109239, "EMPLOYER PVT LTD", "2026-12-24T04:00:00Z"),
  credit(65000, "SOME MUTUAL FUND REDEMPTION AC", "2026-12-23T05:00:00Z"),
  credit(100000, "A BANK CREDIT CARD WITHDRAWAL AC", "2026-12-18T05:00:00Z"),
  credit(14000, "A FRIEND", "2026-12-24T06:00:00Z"),
];

describe("salaryItems", () => {
  it("takes every Budget line, EMIs too, then Save and invest and Personal", () => {
    // Salary 1,80,000: expenses 25,000, EMIs 15,000, saving 45,000, so
    // Personal is 95,000, of which Eating out (8,000) is already a line.
    expect(salaryItems(budget)).toEqual([
      { label: "Rent", amount: 25000 },
      { label: "Car EMI", amount: 12000 },
      { label: "Phone EMI", amount: 3000 },
      { label: "RD", amount: 5000 },
      { label: "Eating out", amount: 8000 },
      { label: "Save and invest", amount: 40000 },
      { label: "Personal", amount: 87000 },
    ]);
  });

  it("leaves Personal out when nothing is left for it", () => {
    expect(
      salaryItems({ ...budget, salary: 50000 }).map((i) => i.label),
    ).not.toContain("Personal");
  });
});

describe("findSalary", () => {
  it("guesses a big credit that isn't a fund, card or refund", () => {
    expect(findSalary(credits, null, 180000, "2026-12-24")).toEqual({
      amount: 109239,
      on: "2026-12-24",
      party: "EMPLOYER PVT LTD",
      known: false,
    });
  });

  it("once known, counts any amount from the same sender (half pay too)", () => {
    const half = [credit(40000, "Employer Pvt Ltd ", "2027-01-24T04:00:00Z")];
    expect(
      findSalary(half, "EMPLOYER PVT LTD", 180000, "2027-01-25"),
    ).toMatchObject({ amount: 40000, known: true });
    // The guess alone would miss it: under half the Budget salary.
    expect(findSalary(half, null, 180000, "2027-01-25")).toBeNull();
  });

  it("only looks back 10 days", () => {
    expect(findSalary(credits, "EMPLOYER PVT LTD", 0, "2027-01-03")).toBeNull();
    expect(
      findSalary(credits, "EMPLOYER PVT LTD", 0, "2027-01-02"),
    ).not.toBeNull();
  });
});

describe("salaryMonthState", () => {
  const base = {
    budget,
    credits,
    salaryFrom: null,
    batches: [],
    today: "2026-12-24",
    nowIso: "2026-12-24T10:00:00Z",
  };

  it("offers to start when the salary lands", () => {
    const s = salaryMonthState(base);
    expect(s).toMatchObject({ kind: "start", total: 180000 });
  });

  it("offers Undo just after starting, then nothing for that month", () => {
    const batches = [
      {
        batch: batchFor("2026-12-24"),
        created_at: "2026-12-24T09:00:00Z",
        amount: 25000,
      },
      {
        batch: batchFor("2026-12-24"),
        created_at: "2026-12-24T09:00:00Z",
        amount: 48000,
      },
    ];
    const justNow = { ...base, nowIso: "2026-12-24T09:00:30Z" };
    expect(salaryMonthState({ ...justNow, batches })).toEqual({
      kind: "undo",
      batch: "salary-2026-12",
      total: 73000,
      count: 2,
    });
    expect(
      salaryMonthState({ ...base, batches, nowIso: "2026-12-24T09:02:00Z" }),
    ).toEqual({ kind: "none" });
  });

  it("stops asking once that salary month is skipped", () => {
    expect(salaryMonthState({ ...base, skipped: "salary-2026-12" })).toEqual({
      kind: "none",
    });
    // A later month asks again.
    expect(
      salaryMonthState({ ...base, skipped: "salary-2026-11" }),
    ).toMatchObject({ kind: "start" });
  });

  it("stays quiet with no salary or nothing in Budget", () => {
    expect(salaryMonthState({ ...base, credits: [] })).toEqual({
      kind: "none",
    });
    expect(
      salaryMonthState({
        ...base,
        budget: { ...budget, salary: 0, fixed: [], save: 0 },
      }),
    ).toEqual({ kind: "none" });
  });
});
