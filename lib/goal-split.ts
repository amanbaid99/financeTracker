// The app's one planner. Every goal number comes from the tracker
// (lib/tracker.ts): Required a month is goalRequiredSip, and the shortfall
// and the split below are worked out from the same tracked goal. Pure:
// callers pass today. Suggestions only; nothing here saves anything.

import { goalRequiredSip, roundUpToStep } from "./goal-required-sip";
import { horizonDate } from "./goal-status";
import { projectedValue, type TrackedGoal } from "./tracker";

// A fund takes its set amount on Budget; extra money never goes to it.
const done = (g: TrackedGoal) =>
  g.type === "savings_fund" ||
  g.status === "reached" ||
  !!g.completed ||
  !!(g.loanState && g.emisCloseFirst);

/** How much a goal will be short on its date at today's pace, in rupees. */
export function goalShort(g: TrackedGoal): number {
  if (done(g)) return 0;
  if (g.billsFund) return g.billsFund.short?.amount ?? 0;
  if (g.projected === null) return 0;
  return Math.max(0, Math.round(g.futureTarget - g.projected));
}

/**
 * What a goal still needs from new money, rounded up to ₹500.
 * Monthly: Required a month minus what already goes in (your Budget SIPs,
 * or the SIPs on its holdings when there's no Budget plan).
 * Once: the one-time amount today that closes its shortfall.
 */
export function goalNeed(
  g: TrackedGoal,
  frequency: "once" | "monthly",
): number {
  if (done(g)) return 0;
  if (frequency === "monthly") {
    const required = goalRequiredSip(g);
    if (required === null) return 0;
    return roundUpToStep(required - (g.plannedMonthly ?? g.monthlySip));
  }
  if (g.billsFund) return roundUpToStep(g.billsFund.topUpNow);
  const short = goalShort(g);
  if (!short) return 0;
  const growth = g.months ? projectedValue(1, 0, g.returnPct, g.months) : 1;
  return roundUpToStep(short / Math.max(1, growth));
}

export interface SplitPart {
  goal: TrackedGoal;
  amount: number;
  /** Part of `amount` beyond what the goal needs: the leftover. */
  extra: number;
}

/**
 * The extra-money order (owner's rule, 13 Dec 2026): the emergency fund,
 * then bills funds, then every other goal by date, nearest first. Goals
 * with no date come last.
 */
export function extraOrder(goals: TrackedGoal[]): TrackedGoal[] {
  const rank = (g: TrackedGoal) =>
    g.type === "emergency_fund" ? 0 : g.billsFund ? 1 : 2;
  return goals
    .filter((g) => !done(g))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (horizonDate(a) ?? "9999").localeCompare(horizonDate(b) ?? "9999") ||
        a.id.localeCompare(b.id),
    );
}

/** The goal with the furthest date: it takes whatever is left over. */
export function furthestGoal(goals: TrackedGoal[]): TrackedGoal | null {
  const dated = extraOrder(goals).filter(
    (g) => g.type !== "emergency_fund" && !g.billsFund && horizonDate(g),
  );
  return dated.at(-1) ?? null;
}

/**
 * Splits an amount across goals: the emergency fund, then bills funds, then
 * the rest by date. Each goal gets what it still needs before the next one
 * gets anything. Whatever is left after every goal is covered goes to the
 * goal with the furthest date. `left` is only above zero when there is no
 * dated goal to take it. `stillShort` is what goals need beyond the amount.
 */
export function splitAmount(
  goals: TrackedGoal[],
  amount: number,
  frequency: "once" | "monthly",
): { parts: SplitPart[]; left: number; stillShort: number } {
  let left = Math.max(0, Math.floor(amount));
  let stillShort = 0;
  const parts: SplitPart[] = [];
  for (const goal of extraOrder(goals)) {
    const need = goalNeed(goal, frequency);
    if (!need) continue;
    const give = Math.min(left, need);
    if (give > 0) parts.push({ goal, amount: give, extra: 0 });
    left -= give;
    stillShort += need - give;
  }
  const last = left > 0 ? furthestGoal(goals) : null;
  if (last) {
    const part = parts.find((p) => p.goal.id === last.id);
    if (part) {
      part.amount += left;
      part.extra = left;
    } else {
      parts.push({ goal: last, amount: left, extra: left });
    }
    left = 0;
  }
  return { parts, left, stillShort };
}

/**
 * One-time extra money covers what Status is short first (owner, 14 Dec
 * 2026): card bills cost far more than goals earn. `keep` stays in the bank;
 * `rest` goes to goals. Monthly amounts skip this: they're SIPs on Budget.
 */
export function bankFirst(
  amount: number,
  short: number,
  frequency: "once" | "monthly",
): { keep: number; rest: number } {
  const keep =
    frequency === "once"
      ? Math.min(Math.max(0, amount), Math.max(0, short))
      : 0;
  return { keep, rest: Math.max(0, amount) - keep };
}
