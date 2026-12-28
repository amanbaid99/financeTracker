import { expect, it } from "vitest";
import { goalBudgets } from "@/lib/budget-goals";
import { trackGoal, type GoalInput, type Investment } from "@/lib/tracker";

const today = "2026-12-28";
const fund = (id: string): Investment => ({
  id,
  kind: "mutual_fund",
  name: id,
  category: "index_fund",
  value: 0,
  monthlySip: 0,
  returnPct: 0,
});
const goal = (id: string, targetDate: string | null): GoalInput => ({
  id,
  name: id,
  type: "custom",
  target: 120000,
  targetDate,
  inflationPct: 0,
  expectedReturnPct: 0,
});

it("shows Budget's amount on each goal, and what you set from Goals", () => {
  const invs = [fund("f1")];
  const links = [{ goalId: "car", investmentId: "f1", percent: 100 }];
  const goals = [
    trackGoal(goal("car", "2027-12-28"), invs, links, today),
    trackGoal(goal("someday", null), invs, links, today),
  ];
  const base = { goals, investments: invs, loans: [], save: 20000, today };

  // Nothing set: the dated goal gets Save and invest; the undated one ₹0.
  const auto = goalBudgets({ ...base, lines: [] });
  expect(auto.get("car")).toMatchObject({ amount: 20000, pinned: false });
  expect(auto.get("someday")).toMatchObject({
    amount: 0,
    pinned: false,
    leaves: [{ holdingId: null, name: "someday", amount: 0 }],
  });

  // ₹5,000 set on the undated goal from Goals: Budget shows it, and the
  // dated goal takes the rest.
  const set = goalBudgets({
    ...base,
    lines: [
      {
        id: "pin-someday-goal",
        name: "someday",
        amount: 5000,
        goalId: "someday",
        holdingId: null,
        wholeGoal: true,
      },
    ],
  });
  expect(set.get("someday")).toMatchObject({ amount: 5000, pinned: true });
  expect(set.get("car")).toMatchObject({
    amount: 15000,
    pinnedElsewhere: 5000,
  });
});
