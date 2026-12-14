import { describe, expect, it } from "vitest";
import { bankFirst, goalNeed, goalShort, splitAmount } from "@/lib/goal-split";
import { trackGoal, type GoalInput, type Investment } from "@/lib/tracker";

const today = "2026-12-01";
const fund = (id: string, value: number, monthlySip = 0): Investment => ({
  id,
  kind: "mutual_fund",
  name: null,
  category: "liquid_fund",
  value,
  monthlySip,
  returnPct: 0,
});
const goal = (
  id: string,
  target: number,
  targetDate: string | null,
  type = "custom",
): GoalInput => ({
  id,
  name: id,
  type,
  target,
  targetDate,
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

it("works out the shortfall at the deadline at today's pace", () => {
  // ₹1,20,000 in 12 months at 0%, ₹60,000 saved and ₹2,000 a month going in.
  const g = track(goal("a", 120000, "2027-12-01"), fund("f", 60000, 2000));
  expect(goalShort(g)).toBe(120000 - 60000 - 2000 * 12);
  expect(goalShort(track(goal("b", 1000, "2027-12-01"), fund("f", 5000)))).toBe(
    0,
  );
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

it("fills the emergency fund, then bills, then goals by date, and the rest goes to the furthest goal", () => {
  const ef = track(
    goal("ef", 60000, "2027-12-01", "emergency_fund"),
    fund("e", 0),
  );
  const trip = track(goal("trip", 24000, "2027-12-01"), fund("t", 0));
  const car = track(goal("car", 48000, "2028-12-01"), fund("c", 0));
  const split = splitAmount([car, trip, ef], 6000, "monthly");
  // Emergency fund first: ₹5,000 a month; the trip (nearer) gets ₹1,000 of its ₹2,000.
  expect(split.parts.map((p) => [p.goal.id, p.amount])).toEqual([
    ["ef", 5000],
    ["trip", 1000],
  ]);
  expect(split.left).toBe(0);
  expect(split.stillShort).toBe(1000 + 2000);

  // Enough for everyone: the ₹3,000 left goes to the car, the furthest date.
  const more = splitAmount([car, trip, ef], 12000, "monthly");
  expect(more.parts.map((p) => [p.goal.id, p.amount, p.extra])).toEqual([
    ["ef", 5000, 0],
    ["trip", 2000, 0],
    ["car", 5000, 3000],
  ]);
  expect(more.left).toBe(0);
  expect(more.stillShort).toBe(0);
});

it("the furthest goal takes the rest even when on pace; reached and undated goals don't", () => {
  const ef = track(
    goal("ef", 60000, "2027-12-01", "emergency_fund"),
    fund("e", 0),
  );
  // On pace already: ₹2,000 a month for 48 months beats ₹60,000.
  const house = track(goal("house", 60000, "2030-12-01"), fund("h", 0, 2000));
  const someday = track(goal("someday", 50000, null), fund("s", 0));
  const split = splitAmount([someday, house, ef], 8000, "monthly");
  expect(split.parts.map((p) => [p.goal.id, p.amount, p.extra])).toEqual([
    ["ef", 5000, 0],
    ["house", 3000, 3000],
  ]);
  // With only undated goals, nothing takes the rest.
  expect(splitAmount([someday], 8000, "monthly").left).toBe(8000);
});

describe("extra money fills what Status is short first", () => {
  it("keeps the short amount in the bank, the rest goes to goals", () => {
    expect(bankFirst(100000, 56405, "once")).toEqual({
      keep: 56405,
      rest: 43595,
    });
  });
  it("keeps it all when the amount is less than the short", () => {
    expect(bankFirst(20000, 56405, "once")).toEqual({ keep: 20000, rest: 0 });
  });
  it("skips the bank when nothing is short, or for monthly money", () => {
    expect(bankFirst(20000, 0, "once")).toEqual({ keep: 0, rest: 20000 });
    expect(bankFirst(20000, 56405, "monthly")).toEqual({
      keep: 0,
      rest: 20000,
    });
  });
});
