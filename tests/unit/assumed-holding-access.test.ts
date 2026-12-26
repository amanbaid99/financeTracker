import { expect, it } from "vitest";
import { trackGoal, type GoalInput, type Investment } from "@/lib/tracker";
const today = "2026-11-23";
const holding: Investment = {
  id: "tax-saver",
  name: "Tax saver fund",
  kind: "mutual_fund",
  category: "elss",
  value: 50000,
  monthlySip: 0,
  returnPct: 0,
  availability: "locked",
  accessibleOn: "2030-01-01",
};
const goal: GoalInput = {
  id: "wedding",
  name: "Wedding",
  type: "wedding",
  target: 100000,
  targetDate: "2028-01-01",
  inflationPct: 0,
  expectedReturnPct: 0,
};
const links = [{ goalId: goal.id, investmentId: holding.id, percent: 100 }];
it("counts linked ELSS value for a wedding without an access-date gate", () => {
  const before = JSON.stringify(holding);
  const tracked = trackGoal(goal, [holding], links, today);
  expect(tracked.current).toBe(50000);
  expect(JSON.stringify(holding)).toBe(before);
});
