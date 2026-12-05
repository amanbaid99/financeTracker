import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GoalsActions } from "@/components/goals-actions";
import { GoalsHero } from "@/components/goals-hero";
import { GoalsOverview } from "@/components/goals-overview";
import { UpdateButton } from "@/components/update-values";
import { buttonVariants } from "@/components/ui/button";
import { loadGoals } from "@/lib/data";
import { sortGoals } from "@/lib/goal-summary";

export const metadata: Metadata = { title: "Goals" };

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; do?: string }>;
}) {
  const { open, do: action } = await searchParams;
  // Planning lives in Budget's Your SIPs now.
  if (action === "plan") redirect("/goals/budget");
  const { goals, investments, links, today } = await loadGoals();
  // Every investment remains updatable from the + menu.
  const goalNames = new Map(goals.map((g) => [g.id, g.name]));
  const updatable = investments.map((i) => ({
    investment: i,
    goals: links
      .filter((l) => l.investmentId === i.id)
      .map((l) => goalNames.get(l.goalId) ?? ""),
  }));

  return (
    <main className="page-wide space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Goals</h1>
        {goals.length > 0 && (
          <GoalsActions
            canUpdate={updatable.length > 0}
            compact
            className="hidden lg:flex"
          />
        )}
      </div>

      {updatable.length > 0 && (
        <UpdateButton
          items={updatable}
          autoOpen={action === "update"}
          showButton={false}
        />
      )}

      {goals.length === 0 ? (
        <div className="space-y-3 rounded-2xl border bg-card p-6 text-center lg:mx-auto lg:max-w-xl">
          <p className="text-lg font-semibold">What are you saving for?</p>
          <p className="text-sm text-muted-foreground">
            Add a goal and your investments, and the app shows if you&apos;ll
            get there on time.
          </p>
          <Link href="/goals/new" className={buttonVariants()}>
            <Plus /> Add your first goal
          </Link>
        </div>
      ) : (
        <>
          <GoalsHero goals={goals} />
          <GoalsActions
            canUpdate={updatable.length > 0}
            className="lg:hidden"
          />
          <GoalsOverview
            goals={sortGoals(goals)}
            investments={investments}
            links={links}
            today={today}
            initialOpen={open ?? null}
            autoExtra={action === "extra"}
          />
        </>
      )}
    </main>
  );
}
