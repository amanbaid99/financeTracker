import { describe, expect, it } from "vitest";
import { mapGoals } from "@/lib/goal-map";
import {
  trackGoal,
  type GoalInput,
  type Investment,
  type Link,
} from "@/lib/tracker";

const today = "2026-12-03";
const inv = (
  id: string,
  value: number,
  kind: string,
  category: string | null = null,
): Investment => ({
  id,
  kind,
  name: null,
  category,
  value,
  monthlySip: 0,
  returnPct: null,
});
const goal = (g: Partial<GoalInput> & { id: string }): GoalInput => ({
  name: g.id,
  type: "custom",
  target: 100000,
  targetDate: null,
  inflationPct: null,
  ...g,
});
const bare = (goals: GoalInput[], investments: Investment[]) =>
  goals.map((g) => trackGoal(g, investments, [], today));
const taken = (links: Link[], goalId: string, investments: Investment[]) =>
  Math.round(
    links
      .filter((l) => l.goalId === goalId)
      .reduce(
        (s, l) =>
          s +
          (investments.find((i) => i.id === l.investmentId)!.value *
            l.percent) /
            100,
        0,
      ),
  );

describe("goal map", () => {
  const investments = [
    inv("fd", 200000, "fd"),
    inv("eq", 500000, "mutual_fund", "flexi_cap"),
    inv("epf", 300000, "epf"),
  ];

  it("keeps your links and fills the other goals from what's left", () => {
    const goals = [
      goal({ id: "travel", target: 150000, targetDate: "2027-06-01" }),
      goal({ id: "car", target: 400000, targetDate: "2032-01-01" }),
      goal({ id: "mine", target: 50000 }),
    ];
    const saved = [{ goalId: "mine", investmentId: "fd", percent: 100 }];
    const m = mapGoals(bare(goals, investments), investments, saved);
    expect(m.linkedBy).toEqual({ mine: "you", travel: null, car: "auto" });
    // The FD is yours, so near-term Travel finds no safe money left.
    expect(taken(m.links, "travel", investments)).toBe(0);
    expect(taken(m.links, "car", investments)).toBe(400000);
    expect(taken(m.links, "mine", investments)).toBe(200000);
    expect(m.spare).toBe(400000); // 1L equity + 3L EPF
  });

  it("goes soonest first, each goal up to its target in today's money", () => {
    const goals = [
      goal({
        id: "later",
        target: 150000,
        targetDate: "2027-10-01",
        inflationPct: 6,
      }),
      goal({ id: "soon", target: 150000, targetDate: "2027-03-01" }),
    ];
    const m = mapGoals(bare(goals, investments), investments, []);
    expect(taken(m.links, "soon", investments)).toBe(150000);
    expect(taken(m.links, "later", investments)).toBe(50000);
  });

  it("gives EPF only to retirement, and nothing to loans or finished goals", () => {
    const goals = [
      goal({
        id: "retire",
        type: "retirement",
        target: 1000000,
        targetDate: "2050-01-01",
      }),
      goal({ id: "done", target: 10000, completed: true }),
    ];
    const m = mapGoals(bare(goals, investments), investments, []);
    expect(
      m.links.some((l) => l.investmentId === "epf" && l.goalId === "retire"),
    ).toBe(true);
    expect(m.linkedBy.done).toBeNull();
    // EPF and equity, not the FD: safe money is kept for nearer goals.
    expect(taken(m.links, "retire", investments)).toBe(800000);
  });
});
