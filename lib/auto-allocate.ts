// Works out which of your money covers which goal, so you never link
// investments by hand. Pure: callers pass goals tracked with no links (for
// what each needs) and today's investments. Nothing is saved.
//
// Order, like a waterfall:
//   1. The emergency fund, up to a third of its target (a safety floor).
//   2. Bills funds and goals due within a year, soonest first.
//   3. The rest of the emergency fund.
//   4. Every other goal in your plan order (must haves before nice to haves).
// Each goal only takes money that suits how far away it is: safe money for
// the next year, low risk for 1 to 3 years, some equity for 3 to 5, equity
// for longer. A goal more than a year away needs less today, because the
// money it takes can grow until then.

import { assetClassOf } from "./portfolio";
import type { Investment, Link, TrackedGoal } from "./tracker";

/** The kinds of money goals draw from. */
export type Pool =
  "cash" | "debt" | "hybrid" | "equity" | "gold" | "retirement";

/** Ready to use within days: savings, liquid and overnight funds, FDs. */
const CASH_CATEGORIES = new Set([
  "liquid_fund",
  "overnight_fund",
  "money_market",
  "arbitrage",
]);

export function poolOf(i: Investment): Pool | null {
  if (i.kind === "fd") return "cash";
  if (CASH_CATEGORIES.has(i.category ?? "")) return "cash";
  const cls = assetClassOf(i);
  if (cls === "other") return null;
  return cls;
}

/** Which money suits a goal, best first. */
export function poolsFor(goal: TrackedGoal): Pool[] {
  if (goal.type === "emergency_fund" || goal.type === "bills_fund")
    return ["cash", "debt"];
  const m = goal.months;
  if (m !== null && m < 12) return ["cash", "debt"];
  if (m !== null && m < 36) return ["debt", "cash", "hybrid"];
  if (m !== null && m < 60) return ["hybrid", "debt", "equity", "gold"];
  return goal.type === "retirement"
    ? ["retirement", "equity", "hybrid", "gold", "debt"]
    : ["equity", "hybrid", "gold", "debt"];
}

export interface GoalCover {
  goalId: string;
  /** Rupees taken from your money today. */
  taken: number;
  /** Still needed on the goal's date after growth, 0 when covered. */
  short: number;
  /** Rupees taken from each pool. */
  byPool: Partial<Record<Pool, number>>;
  /** One plain sentence on why it got this money. */
  why: string;
}

export interface AutoAllocation {
  links: Link[];
  covers: Record<string, GoalCover>;
  /** Money no goal needs right now, by pool. */
  spare: Partial<Record<Pool, number>>;
  spareTotal: number;
  /** Money that can't go to any goal (unknown kind). */
  unplaced: number;
}
