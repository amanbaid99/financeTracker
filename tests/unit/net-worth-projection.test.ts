import { describe, expect, it } from "vitest";
import type { LoanInput } from "@/lib/loan";
import { projectNetWorth } from "@/lib/net-worth-projection";

const loan = (over: Partial<LoanInput> = {}): LoanInput => ({
  outstanding: 1_200_000,
  emi: 30_000,
  ratePct: 9,
  monthsLeft: null,
  asOf: "2026-11-05",
  emiDay: 5,
  ...over,
});

describe("projectNetWorth", () => {
  it("keeps recorded days, replaces today with live figures, then projects monthly", () => {
    const p = projectNetWorth({
      history: [
        { day: "2026-11-20", own: 400_000, owe: 1_250_000 },
        { day: "2026-12-01", own: 1, owe: 1 },
      ],
      now: { own: 500_000, owe: 1_200_000 },
      loans: [loan()],
      monthlySip: 20_000,
      today: "2026-12-01",
    });
    const past = p.points.filter((x) => !x.projected);
    expect(past.map((x) => x.day)).toEqual(["2026-11-20", "2026-12-01"]);
    expect(past[1]).toMatchObject({ own: 500_000, owe: 1_200_000 });
    const next = p.points[2];
    expect(next).toMatchObject({ day: "2027-01-01", own: 520_000, projected: true });
    // One EMI (5 Dec) paid down the loan.
    expect(next.owe).toBeLessThan(1_200_000);
    expect(next.owe).toBeGreaterThan(1_170_000);
  });

  it("finds the first month you own more than you owe", () => {
    const p = projectNetWorth({
      history: [],
      now: { own: 500_000, owe: 1_200_000 },
      loans: [loan()],
      monthlySip: 20_000,
      today: "2026-12-01",
    });
    expect(p.ahead).toBe(false);
    expect(p.cross).not.toBeNull();
    const k = p.points.findIndex((x) => x.day === p.cross);
    expect(p.points[k].own).toBeGreaterThanOrEqual(p.points[k].owe);
    expect(p.points[k - 1].own).toBeLessThan(p.points[k - 1].owe);
    // The window runs a year past the crossing.
    expect(p.points.length - 1 - k).toBe(Math.max(12, 24 - k));
  });

  it("when already ahead, runs until the loans clear", () => {
    const p = projectNetWorth({
      history: [],
      now: { own: 2_000_000, owe: 1_200_000 },
      loans: [loan()],
      monthlySip: 10_000,
      today: "2026-12-01",
    });
    expect(p.ahead).toBe(true);
    expect(p.cross).toBeNull();
    expect(p.debtFree).not.toBeNull();
    expect(p.points.at(-1)!.day > p.debtFree!).toBe(true);
  });

  it("assumes no returns: with no SIPs, what you own stays flat", () => {
    const p = projectNetWorth({
      history: [],
      now: { own: 300_000, owe: 0 },
      loans: [],
      monthlySip: 0,
      today: "2026-12-01",
    });
    expect(p.ahead).toBe(true);
    expect(p.cross).toBeNull();
    expect(p.debtFree).toBeNull();
    expect(new Set(p.points.map((x) => x.own))).toEqual(new Set([300_000]));
    expect(p.points.length).toBeLessThanOrEqual(61);
  });

  it("stops at five years when it never catches up", () => {
    const p = projectNetWorth({
      history: [],
      now: { own: 0, owe: 1_000_000 },
      // Interest-only: the EMI never clears it.
      loans: [loan({ outstanding: 1_000_000, emi: 7_500, ratePct: 9 })],
      monthlySip: 0,
      today: "2026-12-01",
    });
    expect(p.cross).toBeNull();
    expect(p.points.length).toBe(61);
  });

  it("a confirmed balance still comes down on future EMIs", () => {
    const p = projectNetWorth({
      history: [],
      now: { own: 0, owe: 1_200_000 },
      loans: [loan({ confirmed: true, asOf: "2026-12-01" })],
      monthlySip: 0,
      today: "2026-12-01",
    });
    expect(p.points[1].owe).toBeLessThan(1_200_000);
  });
});
