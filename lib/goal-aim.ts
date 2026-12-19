import type { TrackedGoal } from "./tracker";

/** What a goal is aiming for, in today's money (a bills fund: what it should hold now). */
export function goalAim(g: TrackedGoal): number {
  return g.billsFund
    ? Math.max(0, Math.round(g.billsFund.needsToday))
    : g.target;
}

/** Finished, or saved at least what it aims for. */
export function isReached(g: TrackedGoal): boolean {
  const aim = goalAim(g);
  return !!g.completed || (aim > 0 && g.current >= aim);
}

/** Totals for the Goals hero. Finished goals are left out of the money. Pure. */
export function goalsTotals(goals: TrackedGoal[]) {
  const saving = goals.filter((g) => !g.loanState && g.type !== "savings_fund");
  const open = saving.filter((g) => !g.completed);
  const saved = open.reduce((s, g) => s + Math.max(0, g.current), 0);
  const target = open.reduce((s, g) => s + goalAim(g), 0);
  const loans = goals.filter((g) => g.loanState);
  return {
    saved,
    target,
    progress: target > 0 ? Math.min(1, saved / target) : 0,
    goals: saving.length,
    reached: saving.filter(isReached).length,
    loans: loans.length,
    loansLeft: loans.reduce((s, g) => s + Math.max(0, g.loanState!.balance), 0),
  };
}
