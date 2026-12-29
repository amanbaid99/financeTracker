import { expect, it } from "vitest";
import { goalBudgets, itemsToPins } from "@/lib/budget-goals";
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

it("fills each goal by urgency, and keeps what you set", () => {
  const invs = [fund("f1")];
  const links = [{ goalId: "car", investmentId: "f1", percent: 100 }];
  const goals = [
    trackGoal(goal("car", "2027-12-28"), invs, links, today),
    trackGoal(goal("someday", null), invs, links, today),
  ];
  const base = { goals, investments: invs, loans: [], save: 20000, today };

  // Nothing set: the dated goal gets Save and invest (all of it, as the
  // last goal), so it's way ahead; the undated one ₹0.
  const auto = goalBudgets({ ...base, lines: [] });
  expect(auto.get("car")).toMatchObject({ amount: 20000, pinned: false });
  expect(auto.get("car")?.status?.kind).toBe("way-ahead");
  expect(auto.get("someday")).toMatchObject({
    amount: 0,
    pinned: false,
    leaves: [{ holdingId: null, name: "someday", amount: 0 }],
  });

  // ₹5,000 set on the undated goal: Budget shows it, and the dated goal
  // takes the rest.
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

it("puts an amount set on a holding back on the goal it pays for", () => {
  const invs = [fund("f1"), fund("f2")];
  const links = [{ goalId: "car", investmentId: "f1", percent: 100 }];
  const goals = [trackGoal(goal("car", "2027-12-28"), invs, links, today)];
  const b = itemsToPins(
    {
      salary: 100000,
      fixed: [],
      save: 20000,
      lines: [
        {
          id: "item-f1",
          name: "f1",
          amount: 6000,
          goalId: null,
          holdingId: "f1",
        },
        // On no goal, or nothing in it, or a typed name: dropped.
        {
          id: "item-f2",
          name: "f2",
          amount: 3000,
          goalId: null,
          holdingId: "f2",
        },
        {
          id: "item-x",
          name: "Gold",
          amount: 0,
          goalId: null,
          holdingId: "f1",
        },
      ],
      fundIds: [],
      emiOverrides: {},
    },
    goals,
  );
  expect(b.lines).toEqual([
    {
      id: "pin-car-f1",
      name: "f1",
      amount: 6000,
      goalId: "car",
      holdingId: "f1",
    },
  ]);
  expect(
    goalBudgets({
      goals,
      investments: invs,
      loans: [],
      lines: b.lines,
      save: 20000,
      today,
    }).get("car"),
  ).toMatchObject({ amount: 6000, pinned: true });
});
