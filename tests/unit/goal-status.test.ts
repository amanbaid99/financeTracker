import { describe, expect, it } from "vitest";
import { gapOptions, goalStatus, horizonGroup } from "@/lib/goal-status";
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
  it("labels a goal far behind as Behind, and groups it as soon", () => {
    const g = trackGoal(goal({}), [inv(77000, 3000)], link, TODAY);
    expect(goalStatus(g, TODAY)).toEqual({ label: "Behind", tone: "warning" });
    expect(horizonGroup(g, TODAY)).toBe("five");
  });

  it("calls a goal with nothing linked Not started, and a far date Later", () => {
    const g = trackGoal(goal({ targetDate: "2035-01-01" }), [], [], TODAY);
    expect(goalStatus(g, TODAY).label).toBe("Not started");
    expect(horizonGroup(g, TODAY)).toBe("beyond");
  });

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

describe("ways to close a gap", () => {
  it("offers one simple step: invest more a month", () => {
    const g = trackGoal(
      goal({ target: 300000 }),
      [inv(77000, 3000)],
      link,
      TODAY,
    );
    const o = gapOptions(g, TODAY, 500)!;
    expect(o).toEqual({ moreMonthly: g.extraSipNeeded - 500, fromZero: false });
  });

  it("says start when nothing is going in yet", () => {
    const g = trackGoal(
      goal({ type: "retirement", target: 16500000, targetDate: "2059-11-06" }),
      [inv(215000, 0)],
      link,
      TODAY,
    );
    expect(gapOptions(g, TODAY, 0)!.fromZero).toBe(true);
  });

  it("offers nothing when the plan covers the goal", () => {
    const g = trackGoal(goal({}), [inv(77000, 3000)], link, TODAY);
    expect(gapOptions(g, TODAY, g.extraSipNeeded)).toBeNull();
  });
});

describe("always-keep pots", () => {
  it("say Full or Top up, not a date", () => {
    const pot = goal({ type: "custom", target: 10000, keepFull: true });
    expect(
      goalStatus(trackGoal(pot, [inv(10000, 0)], link, TODAY), TODAY),
    ).toEqual({ label: "Full", tone: "success" });
    expect(
      goalStatus(trackGoal(pot, [inv(6000, 0)], link, TODAY), TODAY),
    ).toEqual({ label: "Top up", tone: "warning" });
  });
});
