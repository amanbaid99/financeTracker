import { expect, it } from "vitest";
import {
  inReview,
  lockedStatus,
  spreadSuggestion,
  suggestText,
} from "@/lib/locked-sip";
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

it("says when you put in more than a goal needs", () => {
  const g = tracked();
  const ahead = lockedStatus(g, 11000, today);
  expect(ahead.kind).toBe("ahead");
  expect(ahead.text).toMatch(/^Ahead, reaches it by /);
  expect(ahead.suggest).toBeNull();
  const way = lockedStatus(g, 13000, today);
  expect(way).toMatchObject({ kind: "way-ahead", suggest: 10000 });
  expect(suggestText(way)).toBe("₹10,000 a month is enough");
});

it("shows every suggestion in the review month", () => {
  const g = tracked();
  expect(lockedStatus(g, 9000, today, true).suggest).toBe(10000);
  expect(inReview("2027-04-02", 4)).toBe(true);
  expect(inReview("2027-05-02", 4)).toBe(false);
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

it("spreads a suggestion over holdings in ₹500 steps", () => {
  expect(spreadSuggestion(10000, 3)).toEqual([3000, 3000, 4000]);
  expect(spreadSuggestion(10000, 1)).toEqual([10000]);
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
