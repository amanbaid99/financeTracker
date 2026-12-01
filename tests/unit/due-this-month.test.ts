import { expect, it } from "vitest";
import { dueThisMonth } from "@/lib/due-this-month";
import type { Card } from "@/lib/cards";
import type { TrackedGoal } from "@/lib/tracker";

const today = "2026-12-10";
const card = (bills: Card["bills"]): Card => ({
  id: "c1", label: "Everyday card", annualFee: null, yearStart: null, rewards: null,
  benefits: [], bestFor: [], milestones: [], bills,
});
const bill = (id: string, dueDate: string | null, paid = false, amount = 5000) => ({
  id, month: "2026-11-01", amount, dueDate, paid, note: null,
});

it("lists unpaid card bills and bills fund payments from today to the month's end, by date", () => {
  const goals = [{
    id: "g", billsFund: { upcoming: [
      { name: "Gym", amount: 6000, date: "2026-12-20", covered: true },
      { name: "Insurance", amount: 24000, date: "2027-01-05", covered: true },
    ] },
  } as unknown as TrackedGoal];
  const items = dueThisMonth({
    loans: [],
    cards: [card([bill("a", "2026-12-15"), bill("b", "2026-12-12", true), bill("c", "2026-12-05"), bill("d", null)])],
    goals,
    today,
  });
  expect(items.map((i) => [i.name, i.kind, i.date])).toEqual([
    ["Everyday card", "Card bill", "2026-12-15"],
    ["Gym", "Bills fund", "2026-12-20"],
  ]);
});

it("is empty when nothing is due", () => {
  expect(dueThisMonth({ loans: [], cards: [], goals: [], today })).toEqual([]);
});
