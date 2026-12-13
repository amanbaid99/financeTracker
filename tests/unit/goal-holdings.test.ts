import { expect, it } from "vitest";
import { goalHoldings } from "@/lib/goal-holdings";
import { goalRequiredSip } from "@/lib/goal-required-sip";
import { trackGoal, type GoalInput, type Investment } from "@/lib/tracker";

const today = "2026-12-13";
const fund = (id: string, value: number, monthlySip = 0): Investment => ({
  id,
  kind: "mutual_fund",
  name: id,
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

it("groups holdings under goals with each goal's share, and lists what's left", () => {
  const a = fund("a", 100000, 4000);
  const b = fund("b", 50000);
  const c = fund("c", 20000);
  const invs = [a, b, c];
  const links = [
    { goalId: "ef", investmentId: "a", percent: 60 },
    { goalId: "trip", investmentId: "a", percent: 40 },
    { goalId: "trip", investmentId: "b", percent: 100 },
  ];
  const tracked = [
    trackGoal(goal("trip", 200000, "2027-06-30", "travel"), invs, links, today),
    trackGoal(
      goal("ef", 400000, "2027-12-30", "emergency_fund"),
      invs,
      links,
      today,
    ),
    trackGoal(goal("later", 100000, "2030-01-01"), invs, links, today),
  ];
  const { groups, unlinked, unlinkedValue } = goalHoldings(
    tracked,
    invs,
    today,
  );
  // Goals order: emergency fund first.
  expect(groups.map((g) => g.goal.id)).toEqual(["ef", "trip", "later"]);
  const trip = groups[1];
  expect(
    trip.rows.map((r) => [r.investment.id, r.percent, r.value, r.monthlySip]),
  ).toEqual([
    ["b", 100, 50000, 0],
    ["a", 40, 40000, 1600],
  ]);
  expect(trip.value).toBe(90000);
  expect(trip.monthlySip).toBe(1600);
  expect(trip.progress).toBeCloseTo(90000 / 200000);
  // Required a month is the goal card's number; your SIPs are this goal's share.
  expect(trip.required).toBe(goalRequiredSip(trip.goal));
  expect(trip.required).toBeGreaterThan(0);
  expect(trip.ownMonthly).toBe(1600);
  // A goal with nothing linked still shows, so you can add to it.
  expect(groups[2].rows).toEqual([]);
  expect(groups[2].ownMonthly).toBe(0);
  expect(unlinked.map((r) => r.investment.id)).toEqual(["c"]);
  expect(unlinkedValue).toBe(20000);
});

it("leaves out reached goals with nothing linked", () => {
  const reached = {
    ...trackGoal(goal("done", 1000, null), [], [], today),
    completed: true,
  };
  expect(goalHoldings([reached], [], today).groups).toEqual([]);
});

it("employer-paid SIPs don't count as your own, and undated goals have no required amount", () => {
  const epf: Investment = {
    ...fund("epf", 100000, 7000),
    kind: "epf",
    paidByEmployer: true,
  };
  const links = [{ goalId: "ret", investmentId: "epf", percent: 100 }];
  const ret = trackGoal(
    goal("ret", 5000000, "2050-01-01", "retirement"),
    [epf],
    links,
    today,
  );
  const someday = trackGoal(goal("someday", 50000, null), [epf], [], today);
  const { groups } = goalHoldings([ret, someday], [epf], today);
  expect(groups.find((g) => g.goal.id === "ret")?.ownMonthly).toBe(0);
  expect(groups.find((g) => g.goal.id === "someday")?.required).toBeNull();
});
