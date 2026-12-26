// Which money covers which goal. The owner links some goals by hand (each
// holding wholly to one goal); every other goal is filled from what's left.
// Pure: callers pass goals tracked with no links, today's investments and
// the saved (hand-made) links. Nothing is saved.
//
// Auto rules, kept simple on purpose:
//   - Goals with a hand-made link, finished goals and loans get nothing.
//   - The rest go soonest date first (no date last), each up to its target
//     in today's money (a bills fund: what it should hold today).
//   - Each goal takes money that suits how far away it is (`poolsFor`):
//     safe money for the next year, low risk for 1 to 3 years, equity for
//     longer. EPF, NPS and PPF only go to retirement.

import { poolOf, poolsFor } from "./auto-allocate";
import type { Investment, Link, TrackedGoal } from "./tracker";

export type LinkedBy = "you" | "auto" | null;

export interface GoalMap {
  links: Link[];
  /** Who chose each goal's money: you, the app, or nobody yet. */
  linkedBy: Record<string, LinkedBy>;
  /** Value left over after every goal took what it needs. */
  spare: number;
}

/** What an auto goal takes, in today's money. */
function needOf(g: TrackedGoal): number {
  if (g.billsFund) return Math.max(0, Math.round(g.billsFund.needsToday));
  return Math.max(0, g.target);
}

export function mapGoals(
  goals: TrackedGoal[],
  investments: Investment[],
  saved: Link[],
): GoalMap {
  const ids = new Set(goals.map((g) => g.id));
  const manual = saved.filter(
    (l) =>
      ids.has(l.goalId) && investments.some((i) => i.id === l.investmentId),
  );
  const mine = new Set(manual.map((l) => l.goalId));
  // Value of each holding not already given to a goal by hand.
  const free = new Map(
    investments.map((i) => {
      const used = manual
        .filter((l) => l.investmentId === i.id)
        .reduce((s, l) => s + l.percent, 0);
      return [i.id, Math.max(0, i.value * (1 - Math.min(100, used) / 100))];
    }),
  );
  const auto = goals
    .filter(
      (g) => !mine.has(g.id) && !g.completed && !g.loanState && needOf(g) > 0,
    )
    .sort((a, b) =>
      (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999"),
    );

  const links: Link[] = [...manual];
  const linkedBy: Record<string, LinkedBy> = {};
  for (const g of goals) linkedBy[g.id] = mine.has(g.id) ? "you" : null;

  for (const g of auto) {
    let need = needOf(g);
    for (const pool of poolsFor(g)) {
      const fits = investments
        .filter(
          (i) => poolOf(i) === pool && (free.get(i.id) ?? 0) > 0 && i.value > 0,
        )
        .sort((a, b) => (free.get(b.id) ?? 0) - (free.get(a.id) ?? 0));
      for (const i of fits) {
        if (need <= 0) break;
        const take = Math.min(need, free.get(i.id)!);
        free.set(i.id, free.get(i.id)! - take);
        need -= take;
        links.push({
          goalId: g.id,
          investmentId: i.id,
          percent: (take / i.value) * 100,
        });
        linkedBy[g.id] = "auto";
      }
      if (need <= 0) break;
    }
  }
  const spare = Math.round([...free.values()].reduce((s, v) => s + v, 0));
  return { links, linkedBy, spare };
}
