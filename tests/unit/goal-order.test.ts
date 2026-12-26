import { describe, expect, it } from "vitest";
import { orderGoals } from "@/lib/goal-order";
import type { TrackedGoal } from "@/lib/tracker";

const g = (name: string, over: Partial<TrackedGoal> = {}) =>
  ({
    id: name,
    name,
    type: "custom",
    status: "on_track",
    targetDate: "2030-01-01",
    months: 40,
    planRank: null,
    billsFund: null,
    ...over,
  }) as unknown as TrackedGoal;

describe("orderGoals", () => {
  it("keeps your order: emergency fund, then bills funds, then the rest, reached last", () => {
    const goals = [
      g("Done", { status: "reached", planRank: 1 }),
      g("Travel", { planRank: 3 }),
      g("Emergency", { planRank: 1, type: "emergency_fund" }),
      g("Sinking", { billsFund: {} as TrackedGoal["billsFund"] }),
    ];
    expect(orderGoals(goals, "2026-11-16").map((x) => x.name)).toEqual([
      "Emergency",
      "Sinking",
      "Travel",
      "Done",
    ]);
  });

  it("uses the app's order without one: emergency fund first", () => {
    const goals = [
      g("Trip", { targetDate: "2027-01-01", months: 2 }),
      g("Emergency", { type: "emergency_fund", targetDate: null }),
    ];
    expect(orderGoals(goals, "2026-11-16").map((x) => x.name)).toEqual([
      "Emergency",
      "Trip",
    ]);
  });
});

it("ignores legacy flexible ranks so nearer goals are visible before distant ranked goals", () => {
  const goals = [
    g("Retirement", { targetDate: "2059-11-16", planRank: 6 }),
    g("House", { targetDate: "2040-01-01", planRank: 5 }),
    g("Marriage", { targetDate: "2028-01-01", planRank: 4 }),
    g("Travel", { targetDate: "2027-06-30", months: 7 }),
    g("Safety", {
      type: "bills_fund",
      billsFund: { upcoming: [] } as unknown as TrackedGoal["billsFund"],
      planRank: 1,
    }),
    g("Fun", { targetDate: null }),
  ];
  expect(orderGoals(goals, "2026-11-23").map((g) => g.id)).toEqual([
    "Safety",
    "Travel",
    "Marriage",
    "House",
    "Retirement",
    "Fun",
  ]);
  expect(orderGoals([...goals].reverse(), "2026-11-23")).toEqual(
    orderGoals(goals, "2026-11-23"),
  );
  expect(goals[0].planRank).toBe(6);
});
it("keeps custom essential ranks while flexible goals use deadlines", () => {
  const goals = [
    g("Essential later", {
      goalCategory: "essential",
      planRank: 1,
      targetDate: "2029-01-01",
    }),
    g("Essential soon", {
      goalCategory: "essential",
      planRank: 2,
      targetDate: "2027-01-01",
    }),
    g("Flexible", { planRank: 0, targetDate: "2026-12-01" }),
  ];
  expect(orderGoals(goals, "2026-11-23").map((g) => g.id)).toEqual([
    "Essential later",
    "Essential soon",
    "Flexible",
  ]);
});
it("uses IDs to break equal deadlines and always places reached goals last", () => {
  expect(
    orderGoals(
      [
        g("b"),
        g("a"),
        g("Covered safety", {
          status: "reached",
          billsFund: { upcoming: [] } as unknown as TrackedGoal["billsFund"],
        }),
      ],
      "2026-11-23",
    ).map((g) => g.id),
  ).toEqual(["a", "b", "Covered safety"]);
});

describe("always-keep pots", () => {
  it("come right after the emergency fund", () => {
    const order = orderGoals(
      [
        g("Trip", { targetDate: "2027-03-01", months: 3 }),
        g("Pot", { type: "custom", keepFull: true, targetDate: null }),
        g("EF", { type: "emergency_fund" }),
      ],
      "2026-12-26",
    ).map((x) => x.name);
    expect(order).toEqual(["EF", "Pot", "Trip"]);
  });
});
