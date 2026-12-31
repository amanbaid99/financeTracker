import { expect, it } from "vitest";
import { lockedStatus } from "@/lib/locked-sip";
import { trackGoal, type GoalInput } from "@/lib/tracker";

const today = "2026-12-29";
// ₹1,20,000 in 12 months at no return: ₹10,000 a month.
const goal = (over: Partial<GoalInput> = {}): GoalInput => ({
  id: "g",
  name: "Car",
  type: "custom",
  target: 120000,
  targetDate: "2027-12-29",
  inflationPct: 0,
  expectedReturnPct: 0,
  ...over,
});
const tracked = (over?: Partial<GoalInput>) =>
  trackGoal(goal(over), [], [], today);

it("keeps the SIP and only says how the goal is doing", () => {
  const g = tracked();
  expect(lockedStatus(g, 10000, today)).toMatchObject({
    kind: "on-track",
    suggest: null,
  });
  // 90% or more: still on track, no suggestion.
  expect(lockedStatus(g, 9000, today)).toMatchObject({
    kind: "on-track",
    suggest: null,
  });
  // 75% to 90%: a little behind, no suggestion yet.
  expect(lockedStatus(g, 8000, today)).toMatchObject({
    kind: "behind",
    tone: "warning",
    suggest: null,
  });
  // Under 75%: asks for a change, with what it needs now.
  expect(lockedStatus(g, 7000, today)).toMatchObject({
    kind: "change",
    suggest: 10000,
  });
});

it("asks for an SIP on a goal with none; no date, no check", () => {
  expect(lockedStatus(tracked(), 0, today)).toMatchObject({
    kind: "unset",
    suggest: 10000,
  });
  expect(lockedStatus(tracked({ targetDate: null }), 5000, today).kind).toBe(
    "no-date",
  );
});

it("counts SIPs from their start date: a later start needs a little more", () => {
  const g = tracked();
  // Starting in February from late December: one month less of SIPs.
  const later = lockedStatus(g, 10000, today, false, "2027-02-05");
  expect(later.needed).toBe(11000);
  expect(later.kind).toBe("on-track");
  expect(lockedStatus(g, 7500, today, false, "2027-02-05").kind).toBe("change");
  // Once the date has passed, it makes no difference.
  expect(lockedStatus(g, 10000, today, false, "2026-12-01").needed).toBe(10000);
});

it("counts every SIP payment up to the goal's date when SIPs start later", () => {
  // Travel: ₹30,000 by 30 Mar, seen on 31 Dec, SIPs from 2 Feb. Two
  // payments (2 Feb and 2 Mar): ₹15,000 each, not all of it in one month.
  const day = "2026-12-31";
  const travel = trackGoal(
    goal({ target: 30000, targetDate: "2027-03-30" }),
    [],
    [],
    day,
  );
  expect(lockedStatus(travel, 0, day, false, "2027-02-02").needed).toBe(15000);
  expect(lockedStatus(travel, 15000, day, false, "2027-02-02").kind).toBe(
    "on-track",
  );
  // A goal due before the SIPs start has nothing they can pay into.
  const soon = trackGoal(
    goal({ target: 30000, targetDate: "2027-01-31" }),
    [],
    [],
    day,
  );
  expect(lockedStatus(soon, 0, day, false, "2027-02-02").needed).toBeNull();
});
