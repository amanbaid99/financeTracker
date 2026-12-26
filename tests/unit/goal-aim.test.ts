import { expect, it } from "vitest";
import { goalsTotals, isReached } from "@/lib/goal-aim";
import { goalsPulse, monthlyShortfall } from "@/lib/goal-summary";
import {
  trackGoal,
  type GoalInput,
  type Investment,
  type TrackedGoal,
} from "@/lib/tracker";

const today = "2026-12-01";
const fund = (id: string, value: number): Investment => ({
  id,
  kind: "mutual_fund",
  name: null,
  category: "liquid_fund",
  value,
  monthlySip: 0,
  returnPct: 0,
});
const goal = (id: string, target: number): GoalInput => ({
  id,
  name: id,
  type: "custom",
  target,
  targetDate: "2028-12-01",
  inflationPct: 0,
  expectedReturnPct: 0,
});
const track = (g: GoalInput, inv: Investment) =>
  trackGoal(
    g,
    [inv],
    [{ goalId: g.id, investmentId: inv.id, percent: 100 }],
    today,
  );

it("adds up saved and target across open goals and counts the reached ones", () => {
  const a = track(goal("a", 100000), fund("f", 40000));
  const b = track(goal("b", 50000), fund("g", 60000));
  const done = {
    ...track(goal("c", 80000), fund("h", 0)),
    completed: true,
  } as TrackedGoal;
  expect(isReached(b)).toBe(true);
  const t = goalsTotals([a, b, done]);
  expect(t.saved).toBe(100000);
  expect(t.target).toBe(150000);
  expect(t.progress).toBeCloseTo(100000 / 150000);
  expect(t.goals).toBe(3);
  expect(t.reached).toBe(2);
  expect(t.loans).toBe(0);
  expect(t.loansLeft).toBe(0);
});

it("never shows more than 100% saved", () => {
  expect(goalsTotals([track(goal("a", 1000), fund("f", 5000))]).progress).toBe(
    1,
  );
  expect(goalsTotals([]).progress).toBe(0);
});

it("goalsPulse counts on track, attention and reached, and adds up the monthly gap", () => {
  const sip = (id: string, value: number, monthlySip: number): Investment => ({
    ...fund(id, value),
    monthlySip,
  });
  const fine = track(goal("a", 10000), sip("f", 0, 1000));
  const behind = track(goal("b", 500000), sip("g", 0, 1000));
  const reached = track(goal("c", 5000), fund("h", 6000));
  const p = goalsPulse([fine, behind, reached]);
  expect(fine.status).toBe("on_track");
  expect(behind.status).toBe("behind");
  expect(p.onTrack).toBe(1);
  expect(p.attention).toBe(1);
  expect(p.reached).toBe(1);
  expect(p.monthlyIn).toBe(2000);
  expect(p.monthlyGap).toBe(behind.extraSipNeeded);
  expect(monthlyShortfall(fine)).toBe(0);
  expect(goalsPulse([]).monthlyGap).toBe(0);
});
