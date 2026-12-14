import { describe, expect, it } from "vitest";
import { reachEstimate } from "@/lib/goal-reach";
import { trackGoal, type GoalInput } from "@/lib/tracker";

const TODAY = "2026-12-14";
const goal = (over: Partial<GoalInput>): GoalInput =>
  ({
    id: "g",
    name: "Car",
    type: "car",
    target: 120000,
    targetDate: "2027-12-14",
    inflationPct: 0,
    ...over,
  }) as GoalInput;
// 0% return so the months are easy to check by hand.
const inv = (value: number, sip: number) => ({
  id: "i",
  kind: "fd",
  name: "Savings",
  category: null,
  value,
  monthlySip: sip,
  returnPct: 0,
});
const link = [{ goalId: "g", investmentId: "i", percent: 100 }];
const est = (over: Partial<GoalInput>, value: number, sip: number) =>
  reachEstimate(trackGoal(goal(over), [inv(value, sip)], link, TODAY), TODAY);

describe("reach estimate", () => {
  it("says on time when the SIP gets there before the date", () => {
    // ₹60,000 more at ₹10,000 a month: 6 months.
    expect(est({}, 60000, 10000)).toEqual({
      text: "At ₹10,000 a month, you reach it by Jun 2027, on time.",
      tone: "success",
    });
  });

  it("says how late when the SIP is too small", () => {
    // ₹1,20,000 at ₹5,000 a month: 24 months, the date is 12 away.
    expect(est({}, 0, 5000)).toEqual({
      text: "At ₹5,000 a month, you reach it by Dec 2028, 1 year late.",
      tone: "warning",
    });
  });

  it("gives just the month for a goal with no date", () => {
    expect(est({ targetDate: null }, 0, 40000)?.text).toBe(
      "At ₹40,000 a month, you reach it by Mar 2027.",
    );
  });

  it("says so when nothing goes in", () => {
    expect(est({}, 1000, 0)?.text).toBe(
      "No SIP on this goal yet, so no reach date.",
    );
  });

  it("stays quiet once a goal is reached", () => {
    expect(est({}, 130000, 0)).toBeNull();
  });
});
