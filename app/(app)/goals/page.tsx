import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GoalsHero } from "@/components/goals-hero";
import { GoalsOverview } from "@/components/goals-overview";
import { buttonVariants } from "@/components/ui/button";
import { loadGoals } from "@/lib/data";
import { sortGoals } from "@/lib/goal-summary";

export const metadata: Metadata = { title: "Goals" };

/**
 * Goals on their own (owner, 28 Dec 2026): what's saved for them, then each
 * goal with the money under it. What you own and owe live on Net worth.
 */
export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; do?: string; category?: string }>;
}) {
  const { open, do: action, category } = await searchParams;
  // Old links for holdings and planning go where those live now.
  if (action === "add" || action === "update")
    redirect(
      `/net-worth?do=${action}${category ? `&category=${encodeURIComponent(category)}` : ""}`,
    );
  if (action === "plan") redirect("/goals/budget");
  if (action === "extra") redirect("/cards?do=extra");
  const { goals, investments, links, today } = await loadGoals();

  return (
    <main className="page-wide space-y-5">
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Goals
      </h1>
      {goals.length === 0 ? (
        <div className="space-y-3 rounded-2xl border bg-card p-6 text-center lg:max-w-xl">
          <p className="text-lg font-semibold">What are you saving for?</p>
          <p className="text-sm text-muted-foreground">
            Add a goal, link your investments to it on Net worth, and the app
            shows if you&apos;ll get there on time.
          </p>
          <Link href="/goals/new" className={buttonVariants()}>
            <Plus /> Add your first goal
          </Link>
        </div>
      ) : (
        <>
          <GoalsHero goals={goals} />
          <div className="lg:max-w-3xl">
            <GoalsOverview
              goals={sortGoals(goals)}
              investments={investments}
              links={links}
              today={today}
              initialOpen={open ?? null}
            />
          </div>
        </>
      )}
    </main>
  );
}
