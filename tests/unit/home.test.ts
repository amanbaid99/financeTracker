import { describe, expect, it } from "vitest";
import { cardMilestones, focusGoals } from "@/lib/home";
import type { TrackedGoal } from "@/lib/tracker";
import type { Card, Milestone } from "@/lib/cards";
import type { Loan } from "@/lib/loans";

const today = "2026-11-18";
const goal = (id: string, planRank: number, status = "on_track") => ({
  id, name: id, type: "custom", status, planRank, targetDate: "2027-01-01", months: 2,
}) as TrackedGoal;
const milestone = (id: string, deadline: string | null, target = 10000): Milestone => ({
  id, name: "Bonus points", reward: null, period: "once", deadline, target, createdAt: "2026-01-01T00:00:00Z",
});
const card = (milestones: Milestone[], amount = 1000): Card => ({
  id: "card-a", label: "Everyday card", annualFee: null, yearStart: null, rewards: null, benefits: [], bestFor: [], milestones,
  bills: [{ id: "bill", month: "2026-11-01", amount, paid: true, dueDate: null, note: null }],
});
describe("Home focus", () => {
  it("follows flexible goal deadlines, skips reached goals and lists every other goal", () => {
    const goals = [goal("four", 4), goal("done", 0, "reached"), goal("two", 2), goal("one", 1), goal("three", 3)].map(g=>({...g,targetDate:`2027-0${g.planRank!+1}-01`}));
    expect(focusGoals(goals, today).map((g) => g.id)).toEqual(["one", "two", "three", "four"]);
    expect(goals[0].id).toBe("four");
    expect(focusGoals([goal("done", 0, "reached")], today)).toEqual([]);
  });
  it("shows one open milestone per card, the one ending soonest, and leaves reached, expired and invalid ones out", () => {
    const result = cardMilestones([card([
      milestone("later", "2026-12-31"), milestone("done", "2026-11-20", 100),
      milestone("expired", "2026-10-31"), milestone("next", "2026-11-30"),
      milestone("invalid", "2026-11-19", 0), milestone("undated", null),
    ])], [], today);
    expect(result).toHaveLength(1);
    expect(result[0].state.id).toBe("next");
    expect(result[0].state.remaining).toBe(9000);
    expect(cardMilestones([], [], today)).toEqual([]);
    expect(cardMilestones([card([milestone("done", null, 100)])], [], today)).toEqual([]);
  });
  it("lists every card with an open milestone, soonest deadline first", () => {
    const later = card([milestone("closest", "2026-12-31", 10000)], 8000);
    const sooner = { ...card([milestone("early", "2026-11-20", 100000)], 90000), id: "card-b" };
    expect(cardMilestones([later, sooner], [], today).map((m) => m.card.id)).toEqual(["card-b", "card-a"]);
  });
  it("excludes card loan EMIs from eligible spending", () => {
    const loan = { id: "loan", name: "Card loan", type: "card", cardId: "card-a", outstanding: 20000, asOf: today, confirmedOn: today, ratePct: 0, emi: 1000, monthsLeft: 20, emiDay: 10, billDay: 1, firstEmi: "2026-01-10", principal: 30000, takenOn: null, totalEmis: null, foreclosurePct: null, foreclosureGst: false, payments: [], goal: null } as Loan;
    const [result] = cardMilestones([card([milestone("target", null)], 2000)], [loan], today);
    expect(result.state.spentNow).toBe(1000);
    expect(result.state.remaining).toBe(9000);
  });
});
