// Fund goals (owner, 19 Dec 2026): a set amount each month, no target.
import { describe, expect, it } from "vitest";
import { goalAim, goalsTotals, isReached } from "@/lib/goal-aim";
import { goalRequiredSip } from "@/lib/goal-required-sip";
import { goalNeed, goalShort } from "@/lib/goal-split";
import { goalHeadline, goalsPulse, monthlyShortfall } from "@/lib/goal-summary";
import { reachEstimate } from "@/lib/goal-reach";
import { splitSave } from "@/lib/save-split";
import { trackGoal, type Investment } from "@/lib/tracker";

const TODAY = "2026-12-19";
const savings: Investment = {
  id: "sav",
  kind: "savings",
  name: null,
  category: null,
  value: 12000,
  monthlySip: 0,
  returnPct: null,
};
const fund = trackGoal(
  {
    id: "fun",
    name: "Fun fund",
    type: "savings_fund",
    target: 0,
    targetDate: null,
    inflationPct: null,
    fundMonthly: 3000,
  },
  [savings],
  [{ goalId: "fun", investmentId: "sav", percent: 100 }],
  TODAY,
);

describe("fund goal", () => {
  it("holds what's in it, with no target, date or shortfall", () => {
    expect(fund.current).toBe(12000);
    expect(fund.futureTarget).toBe(0);
    expect(fund.status).toBe("on_track");
    expect(isReached(fund)).toBe(false);
    expect(goalAim(fund)).toBe(0);
    expect(goalShort(fund)).toBe(0);
    expect(monthlyShortfall(fund)).toBe(0);
    expect(reachEstimate(fund, TODAY)).toBeNull();
  });

  it("needs exactly its monthly amount on Budget", () => {
    expect(goalRequiredSip(fund)).toBe(3000);
  });

  it("never asks for extra money", () => {
    expect(goalNeed(fund, "monthly")).toBe(0);
    expect(goalNeed(fund, "once")).toBe(0);
  });

  it("says what goes in each month", () => {
    expect(goalHeadline(fund).text).toBe("₹3,000 a month");
  });

  it("stays out of the goals totals and on track count", () => {
    expect(goalsTotals([fund]).goals).toBe(0);
    expect(goalsTotals([fund]).saved).toBe(0);
    expect(goalsPulse([fund]).onTrack).toBe(0);
  });

  it("gets its amount from Save and invest, never the leftover", () => {
    const r = splitSave(
      20000,
      [
        {
          id: "house",
          name: "House",
          type: "house_down_payment",
          required: 10000,
          holdings: [{ id: "idx", name: "Index" }],
        },
        {
          id: "fun",
          name: "Fun fund",
          type: "savings_fund",
          required: 3000,
          fixed: true,
          holdings: [{ id: "sav", name: "Savings" }],
        },
      ],
      new Map(),
    );
    expect(r.goals.find((g) => g.id === "fun")!.amount).toBe(3000);
    expect(r.goals.find((g) => g.id === "house")!.amount).toBe(17000);
  });
});
