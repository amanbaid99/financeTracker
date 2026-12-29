import { expect, it } from "vitest";
import { budgetNeeds, itemsFromGoals, linkItems } from "@/lib/budget-migrate";
import { saveItems, type SimpleBudget } from "@/lib/simple-budget";
import { trackGoal, type GoalInput, type Investment } from "@/lib/tracker";

const today = "2026-12-28";
const fund = (id: string, category: string): Investment => ({
  id,
  kind: "mutual_fund",
  name: id,
  category,
  value: 0,
  monthlySip: 0,
  returnPct: 0,
});
const goal = (id: string, type: string): GoalInput => ({
  id,
  name: id,
  type,
  target: 120000,
  targetDate: "2027-12-28",
  inflationPct: 0,
  expectedReturnPct: 0,
});
const base: SimpleBudget = {
  salary: 100000,
  fixed: [],
  save: 30000,
  lines: [],
  fundIds: [],
  emiOverrides: {},
  personal: 70000,
  emisByHand: true,
};

it("turns an older budget's goal split into items once, keeping the amounts", () => {
  const invs = [fund("Index SIP", "index_fund")];
  const links = [{ goalId: "car", investmentId: "Index SIP", percent: 100 }];
  const goals = [
    trackGoal(goal("trip", "travel"), invs, links, today),
    trackGoal(goal("car", "custom"), invs, links, today),
  ];
  const needs = budgetNeeds({
    goals,
    investments: invs,
    loans: [],
    lines: [],
    today,
  });
  const b = itemsFromGoals(base, needs);
  expect(b.itemsByHand).toBe(true);
  expect(
    b.lines.map((l) => [l.name, l.amount, l.saveKind, l.goalId, l.item]),
  ).toEqual([
    ["Index SIP", 10000, "investments", null, true],
    ["trip", 20000, "savings", null, true],
  ]);
  // Already items: left as they are.
  expect(itemsFromGoals(b, [])).toBe(b);
});

it("shows what's not given out yet, and savings against investments", () => {
  const b: SimpleBudget = {
    ...base,
    itemsByHand: true,
    lines: [
      {
        id: "a",
        name: "RD",
        amount: 5000,
        goalId: null,
        item: true,
        saveKind: "savings",
      },
      {
        id: "b",
        name: "Index fund SIP",
        amount: 15000,
        goalId: null,
        item: true,
        saveKind: "investments",
      },
    ],
  };
  expect(saveItems(b)).toMatchObject({
    given: 20000,
    left: 10000,
    savings: 5000,
    investments: 15000,
    savingsPct: 25,
  });
  expect(saveItems({ ...b, save: 15000 }).left).toBe(-5000);
});

it("gives items made from a holding their holding back", () => {
  const h = "11111111-1111-4111-8111-111111111111";
  const b: SimpleBudget = {
    ...base,
    itemsByHand: true,
    lines: [
      {
        id: `item-${h}`,
        name: "Index SIP",
        amount: 4000,
        goalId: null,
        item: true,
      },
      {
        id: "item-goal-x",
        name: "Trip",
        amount: 1000,
        goalId: null,
        item: true,
      },
    ],
  };
  const linked = linkItems(b, [
    { id: h, name: "Index SIP", saveKind: "investments" },
  ]);
  expect(linked.lines.map((l) => l.holdingId ?? null)).toEqual([h, null]);
  // An amount on a holding takes the holding's type as it is now.
  const relinked = linkItems(
    { ...b, lines: [{ ...b.lines[0], holdingId: h, saveKind: "investments" }] },
    [{ id: h, name: "Liquid", saveKind: "savings" }],
  );
  expect(relinked.lines[0].saveKind).toBe("savings");
});
