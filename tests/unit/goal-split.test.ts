import { expect, it } from "vitest";
import { goalNeed, goalShort, splitAmount } from "@/lib/goal-split";
import { trackGoal, type GoalInput, type Investment } from "@/lib/tracker";

const today = "2026-12-01";
const fund = (id: string, value: number, monthlySip = 0): Investment => ({
  id, kind: "mutual_fund", name: null, category: "liquid_fund", value, monthlySip, returnPct: 0,
});
const goal = (id: string, target: number, targetDate: string | null, type = "custom"): GoalInput => ({
  id, name: id, type, target, targetDate, inflationPct: 0, expectedReturnPct: 0,
});
const track = (g: GoalInput, inv: Investment) =>
  trackGoal(g, [inv], [{ goalId: g.id, investmentId: inv.id, percent: 100 }], today);

it("works out the shortfall at the deadline at today's pace", () => {
  // ₹1,20,000 in 12 months at 0%, ₹60,000 saved and ₹2,000 a month going in.
  const g = track(goal("a", 120000, "2027-12-01"), fund("f", 60000, 2000));
  expect(goalShort(g)).toBe(120000 - 60000 - 2000 * 12);
  expect(goalShort(track(goal("b", 1000, "2027-12-01"), fund("f", 5000)))).toBe(0);
});

it("monthly need is Required minus what already goes in, rounded up to ₹500", () => {
  const g = track(goal("a", 120000, "2027-12-01"), fund("f", 60000, 2000));
  // Required ₹5,000; ₹2,000 already going in.
  expect(goalNeed(g, "monthly")).toBe(3000);
  // A Budget SIP plan counts instead of the holding's SIP.
  expect(goalNeed({ ...g, plannedMonthly: 4800 }, "monthly")).toBe(500);
  expect(goalNeed({ ...g, plannedMonthly: 6000 }, "monthly")).toBe(0);
});

it("one-time need closes the shortfall today, rounded up to ₹500", () => {
  const g = track(goal("a", 120000, "2027-12-01"), fund("f", 60000, 2000));
  expect(goalNeed(g, "once")).toBe(36000);
});

it("fills goals in the Goals order, each up to its need, and reports what's left", () => {
  const ef = track(goal("ef", 60000, "2027-12-01", "emergency_fund"), fund("e", 0));
  const trip = track(goal("trip", 24000, "2027-12-01"), fund("t", 0));
  const split = splitAmount([trip, ef], 6000, "monthly", today);
  // Emergency fund first: ₹5,000 a month; the trip gets the remaining ₹1,000 of its ₹2,000.
  expect(split.parts.map((p) => [p.goal.id, p.amount])).toEqual([["ef", 5000], ["trip", 1000]]);
  expect(split.left).toBe(0);
  expect(split.stillShort).toBe(1000);
  const more = splitAmount([trip, ef], 10000, "monthly", today);
  expect(more.left).toBe(3000);
  expect(more.stillShort).toBe(0);
});
