import { expect, it } from "vitest";
import { goalRequiredSip } from "@/lib/goal-required-sip";
import { trackGoal, type GoalInput, type Investment } from "@/lib/tracker";
import type { TrackedGoal } from "@/lib/tracker";
const goal = {
  futureTarget: 120000,
  current: 0,
  returnPct: 0,
  months: 12,
  monthlySip: 15000,
  extraSipNeeded: 0,
} as TrackedGoal;
it("shows total required funding rather than an existing overlarge SIP", () => {
  expect(goalRequiredSip(goal)).toBe(10000);
});
it("counts existing corpus and uses recurring bill requirements", () => {
  expect(goalRequiredSip({ ...goal, current: 60000 })).toBe(5000);
  expect(
    goalRequiredSip({
      ...goal,
      billsFund: { monthlyNeed: 1234.5 } as TrackedGoal["billsFund"],
    }),
  ).toBe(1500);
});
it("omits estimates without a viable deadline and handles funded goals", () => {
  expect(goalRequiredSip({ ...goal, months: null })).toBeNull();
  expect(goalRequiredSip({ ...goal, months: 0 })).toBeNull();
  expect(goalRequiredSip({ ...goal, current: 120000 })).toBe(0);
});

it("rounds up to the next ₹500", () => {
  expect(goalRequiredSip({ ...goal, futureTarget: 120012 })).toBe(10500);
  expect(goalRequiredSip({ ...goal, futureTarget: 114000 })).toBe(9500);
});

it("takes off what an employer pays in from salary, but not your own SIPs", () => {
  const input: GoalInput = {
    id: "ret",
    name: "Retirement",
    type: "retirement",
    target: 360000,
    targetDate: "2027-11-26",
    inflationPct: 0,
  };
  const epf: Investment = {
    id: "epf",
    kind: "epf",
    name: null,
    category: null,
    value: 0,
    monthlySip: 15000,
    returnPct: 0,
    paidByEmployer: true,
  };
  const fund: Investment = {
    id: "fund",
    kind: "mutual_fund",
    name: null,
    category: null,
    value: 0,
    monthlySip: 5000,
    returnPct: 0,
  };
  const links = [
    { goalId: "ret", investmentId: "epf", percent: 100 },
    { goalId: "ret", investmentId: "fund", percent: 100 },
  ];
  // ₹30,000 a month needed; ₹15,000 already comes from the employer.
  expect(
    goalRequiredSip(trackGoal(input, [epf, fund], links, "2026-11-26")),
  ).toBe(15000);
  // Not marked as employer-paid: nothing is taken off.
  expect(
    goalRequiredSip(
      trackGoal(
        input,
        [{ ...epf, paidByEmployer: false }, fund],
        links,
        "2026-11-26",
      ),
    ),
  ).toBe(30000);
  // Half linked: half the employer money counts.
  expect(
    goalRequiredSip(
      trackGoal(
        input,
        [epf, fund],
        [{ ...links[0], percent: 50 }, links[1]],
        "2026-11-26",
      ),
    ),
  ).toBe(22500);
  // Employer covers it all: never below zero.
  expect(
    goalRequiredSip(
      trackGoal(
        input,
        [{ ...epf, monthlySip: 40000 }, fund],
        links,
        "2026-11-26",
      ),
    ),
  ).toBe(0);
});

it("always-keep pots ask for what tops them back up, with no date", () => {
  const pot = {
    ...goal,
    type: "custom",
    target: 10000,
    futureTarget: 10000,
    months: null,
    keepFull: true,
  } as TrackedGoal;
  // Empty: the whole ₹10,000 this month.
  expect(goalRequiredSip(pot)).toBe(10000);
  // ₹3,450 used from it: refill that, to the next ₹100.
  expect(goalRequiredSip({ ...pot, current: 6550 })).toBe(3500);
  // Full: nothing.
  expect(goalRequiredSip({ ...pot, current: 10000 })).toBe(0);
});
