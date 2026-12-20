"use client";

import { useRouter } from "next/navigation";
import { GoalForm } from "@/components/goal-form";
import { setMindStatus } from "@/lib/mind-actions";

/**
 * `initial` comes from On my mind's "Make it a goal": the name and price
 * are filled in, and saving the goal marks that note as made a goal.
 */
export function NewGoal({
  today,
  initial,
  fromMind,
}: {
  today: string;
  initial?: { name?: string; target?: number };
  fromMind?: string;
}) {
  const router = useRouter();
  return (
    <GoalForm
      goal={null}
      today={today}
      initial={initial}
      onSaved={async (id) => {
        if (fromMind)
          await setMindStatus({ id: fromMind, status: "goal" }).catch(() => {});
        router.push(`/goals?open=${id}`);
      }}
    />
  );
}
