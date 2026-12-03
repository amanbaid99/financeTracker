import { describe, expect, it } from "vitest";
import { recentUse, type Bill } from "@/lib/cards";

const bill = (month: string, amount: number): Bill => ({
  id: month,
  month,
  amount,
  dueDate: null,
  paid: true,
  note: null,
});
const TODAY = "2026-12-03";

describe("recentUse", () => {
  it("counts bills from this month and the two before", () => {
    const card = {
      statementDay: 20,
      bills: [
        bill("2026-12-01", 100),
        bill("2026-11-01", 200),
        bill("2026-10-01", 300),
        bill("2026-09-01", 5000),
      ],
    };
    expect(recentUse(card, [], TODAY)).toBe(600);
  });

  it("works across the new year", () => {
    const card = {
      statementDay: null,
      bills: [bill("2026-11-01", 200), bill("2026-10-01", 300)],
    };
    expect(recentUse(card, [], "2027-01-10")).toBe(200);
  });

  it("adds email spends after the latest bill only, not credits", () => {
    const card = { statementDay: 20, bills: [bill("2026-11-01", 1000)] };
    const spends = [
      { amount: 50, kind: "spend" as const, day: "2026-11-15" },
      { amount: 70, kind: "spend" as const, day: "2026-11-25" },
      { amount: 30, kind: "credit" as const, day: "2026-11-26" },
    ];
    // Latest bill is 20 Nov: the 15 Nov spend is already in it.
    expect(recentUse(card, spends, TODAY)).toBe(1070);
  });

  it("counts every email spend when there are no bills", () => {
    const spends = [
      { amount: 50, kind: "spend" as const, day: "2026-11-15" },
      { amount: 70, kind: "spend" as const, day: "2026-12-01" },
    ];
    expect(recentUse({ statementDay: null, bills: [] }, spends, TODAY)).toBe(
      120,
    );
  });
});
