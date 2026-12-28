"use client";

import { useDayRefresh } from "@/components/use-day-refresh";
import { GoalList } from "@/components/goal-list";
import type { GoalBudget } from "@/lib/budget-goals";
import type { Investment, Link, TrackedGoal } from "@/lib/tracker";

/** Your goals, refreshed when the day changes. */
export function GoalsOverview(props: {
  goals: TrackedGoal[];
  investments: Investment[];
  links: Link[];
  today: string;
  initialOpen: string | null;
  budgets: Record<string, GoalBudget> | null;
}) {
  useDayRefresh(props.today);
  return (
    <div id="your-goals" className="scroll-mt-20">
      <GoalList {...props} />
    </div>
  );
}
