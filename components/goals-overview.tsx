"use client";

import { useDayRefresh } from "@/components/use-day-refresh";
import { GoalList } from "@/components/goal-list";
import { ExtraMoney } from "@/components/extra-money";
import type { Investment, Link, TrackedGoal } from "@/lib/tracker";

/** Your goals, refreshed when the day changes. */
export function GoalsOverview(props: {
  goals: TrackedGoal[];
  investments: Investment[];
  links: Link[];
  today: string;
  initialOpen: string | null;
  repayments?: { loanId: string; amount: number }[];
  /** Opened from the + menu's "I have extra money". */
  autoExtra?: boolean;
}) {
  useDayRefresh(props.today);
  return (
    <>
      <ExtraMoney goals={props.goals} autoOpen={props.autoExtra} />
      <div id="your-goals" className="scroll-mt-20">
        <GoalList {...props} />
      </div>
    </>
  );
}
