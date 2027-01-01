import { describe, expect, it } from "vitest";
import { guiltFree } from "@/lib/guilt-free";

describe("guilt-free money until salary", () => {
  it("is Overall less the daily amount for every day to salary", () => {
    // 1 Jan to 29 Jan: 28 days, ₹22,400 kept.
    expect(
      guiltFree({ overall: 30361, today: "2027-01-01", floor: 800 }),
    ).toEqual({
      payday: "2027-01-29",
      days: 28,
      floor: 800,
      kept: 22400,
      left: 7961,
      short: 0,
    });
  });

  it("stops at ₹0 and says how much food and travel isn't covered", () => {
    const g = guiltFree({ overall: 10000, today: "2027-01-01", floor: 800 });
    expect(g.left).toBe(0);
    expect(g.short).toBe(12400);
    // Overall below zero: short by that too.
    expect(
      guiltFree({ overall: -5000, today: "2027-01-01", floor: 800 }).short,
    ).toBe(27400);
  });

  it("is all of Overall without a daily amount", () => {
    const g = guiltFree({ overall: 30361, today: "2027-01-01", floor: null });
    expect(g).toMatchObject({ kept: 0, left: 30361, short: 0 });
  });
});
