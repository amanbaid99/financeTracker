import { describe, expect, it } from "vitest";
import { safeToSpend } from "@/lib/safe-to-spend";

describe("safeToSpend", () => {
  it("is Personal minus card spends so far", () => {
    expect(safeToSpend(30000, 12000, 80000)).toMatchObject({
      amount: 18000,
      over: 0,
      bankLimited: false,
    });
  });

  it("is limited by the bank after bills due now", () => {
    expect(safeToSpend(30000, 12000, 5000)).toMatchObject({
      amount: 5000,
      bankLimited: true,
    });
  });

  it("never goes below zero, and says how much over", () => {
    expect(safeToSpend(30000, 34000, 80000)).toMatchObject({
      amount: 0,
      over: 4000,
      bankLimited: false,
    });
    expect(safeToSpend(30000, 0, -2000)?.amount).toBe(0);
  });

  it("works without a bank balance, and is null without a Budget", () => {
    expect(safeToSpend(30000, 1000, null)?.amount).toBe(29000);
    expect(safeToSpend(null, 1000, 5000)).toBeNull();
  });
});
