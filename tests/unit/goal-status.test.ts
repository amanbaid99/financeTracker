import { describe, expect, it } from "vitest";
import { horizonGroup } from "@/lib/goal-status";
import { trackGoal, type GoalInput } from "@/lib/tracker";

const TODAY = "2026-10-31";
const goal = (over: Partial<GoalInput>): GoalInput =>
  ({
    id: "g",
    name: "Wedding",
    type: "wedding",
    target: 1500000,
    targetDate: "2028-02-01",
    inflationPct: 6,
    ...over,
  }) as GoalInput;
const inv = (value: number, sip: number) => ({
  id: "i",
  kind: "mutual_fund",
  name: "Arbitrage fund",
  category: "arbitrage",
  value,
  monthlySip: sip,
  returnPct: null,
});
const link = [{ goalId: "g", investmentId: "i", percent: 100 }];

describe("goal status", () => {
  it("puts goals with no date under No fixed date", () => {
    const g = trackGoal(
      goal({ type: "emergency_fund", targetDate: null, inflationPct: 0 }),
      [inv(140000, 5000)],
      link,
      TODAY,
    );
    expect(horizonGroup(g, TODAY)).toBe("ongoing");
  });
});

describe("time groups", () => {
  const at = (targetDate: string) =>
    horizonGroup(trackGoal(goal({ targetDate }), [], [], TODAY), TODAY);
  it("puts each date in the right group", () => {
    expect(at("2026-11-20")).toBe("month");
    expect(at("2027-01-15")).toBe("quarter");
    expect(at("2027-04-01")).toBe("half");
    expect(at("2027-10-01")).toBe("year");
    expect(at("2030-06-01")).toBe("five");
    expect(at("2040-01-01")).toBe("beyond");
  });
});
