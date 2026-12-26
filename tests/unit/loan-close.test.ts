import { describe, expect, it } from "vitest";
import { closePlan } from "@/lib/loan-close";
import { loanState } from "@/lib/loan";

const today = "2026-12-26";
const emiLoan = loanState(
  {
    outstanding: 1000000,
    emi: 12668,
    ratePct: 9,
    monthsLeft: null,
    emiDay: 5,
    asOf: "2026-12-05",
    firstEmi: null,
    foreclosurePct: null,
    foreclosureGst: false,
  },
  today,
);
const family = loanState(
  {
    outstanding: 151000,
    emi: null,
    ratePct: 0,
    monthsLeft: null,
    emiDay: 26,
    asOf: today,
    firstEmi: null,
    foreclosurePct: null,
    foreclosureGst: false,
  },
  today,
);

describe("closePlan", () => {
  it("saves what's owed on the date, month by month", () => {
    const plan = closePlan(family, "2027-06-26", today);
    expect(plan).toEqual({
      kind: "save",
      need: 151000,
      monthly: 25167,
      months: 6,
      interestSaved: 0,
    });
  });
  it("counts the EMIs paid until then", () => {
    const plan = closePlan(emiLoan, "2027-12-26", today);
    expect(plan?.kind).toBe("save");
    if (plan?.kind !== "save") return;
    // 12 EMIs paid by then: less is owed than today.
    expect(plan.need).toBeLessThan(1000000);
    expect(plan.months).toBe(12);
    expect(plan.interestSaved).toBeGreaterThan(0);
  });
  it("says when the EMIs close it first", () => {
    expect(closePlan(emiLoan, "2040-01-01", today)?.kind).toBe("on-its-own");
  });
  it("is nothing without a date, and passed once it's gone", () => {
    expect(closePlan(family, null, today)).toBeNull();
    expect(closePlan(family, "2026-12-01", today)).toEqual({ kind: "passed" });
  });
});
