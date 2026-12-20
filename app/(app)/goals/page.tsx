import { redirect } from "next/navigation";
import { FileUp, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GoalsActions } from "@/components/goals-actions";
import { GoalsHero } from "@/components/goals-hero";
import { GoalsOverview } from "@/components/goals-overview";
import { OnMyMind } from "@/components/on-my-mind";
import { OweList } from "@/components/owe-list";
import { PortfolioOverview } from "@/components/portfolio-overview";
import { UnallocatedMoney } from "@/components/unallocated-money";
import { UpdateButton } from "@/components/update-values";
import { buttonVariants } from "@/components/ui/button";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import {
  loadBudget,
  loadCurrentNetWorth,
  loadGoals,
  loadLoans,
  loadRepayments,
  loadSnapshot,
  requireUser,
} from "@/lib/data";
import type { MindItem } from "@/lib/mind";
import { emisAsLines, readSimpleBudget, settle } from "@/lib/simple-budget";
import { sortGoals } from "@/lib/goal-summary";
import { buildPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Goals" };

/** On my mind notes. If they can't load, the section just stays empty. */
async function loadMind(): Promise<MindItem[]> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("mind_items")
    .select("id, text, kind, price, fix, status, created_at")
    .eq("user_id", user.id);
  return (data ?? []).map((r) => ({
    id: r.id,
    text: r.text,
    kind: r.kind === "worry" ? "worry" : "want",
    price: r.price,
    fix: r.fix,
    status: r.status === "goal" || r.status === "handled" ? r.status : "open",
    createdAt: r.created_at,
  }));
}

/** Personal a month from the saved budget, the same number Budget shows. */
async function loadPersonal(): Promise<number> {
  const { loanEmis, recordIncome } = await loadBudget();
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  return (
    settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis)).personal ?? 0
  );
}

/** Fund kinds a link can prefill when adding a holding (`?do=add&category=`). */
const PREFILL = [
  "liquid_fund",
  "short_debt_fund",
  "balanced_advantage",
  "equity_index",
];

/**
 * Goals and net worth on one page (owner, 14 Dec 2026): net worth and goal
 * progress at the top, each goal with the money under it, then what you own
 * by asset, what you owe, and money not linked to a goal.
 */
export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; do?: string; category?: string }>;
}) {
  const { open, do: action, category } = await searchParams;
  // Planning lives in Budget's Your SIPs now.
  if (action === "plan") redirect("/goals/budget");
  // I have extra money lives on Status now.
  if (action === "extra") redirect("/cards?do=extra");
  const [
    { goals, investments, links, today },
    snap,
    worth,
    loans,
    repayments,
    mind,
    personal,
  ] = await Promise.all([
    loadGoals(),
    loadSnapshot(),
    loadCurrentNetWorth(),
    loadLoans(),
    loadRepayments(),
    loadMind(),
    loadPersonal().catch(() => 0),
  ]);
  const initialCategory =
    action === "add" && PREFILL.includes(category ?? "") ? category! : null;
  const portfolio = buildPortfolio(investments);
  // Every investment remains updatable from the + menu.
  const goalNames = new Map(goals.map((g) => [g.id, g.name]));
  const updatable = investments.map((i) => ({
    investment: i,
    goals: links
      .filter((l) => l.investmentId === i.id)
      .map((l) => goalNames.get(l.goalId) ?? ""),
  }));
  const lastImportAt = snap.settings?.last_cas_import_at ?? null;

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

      {goals.length === 0 && investments.length === 0 ? (
        <div className="space-y-3 rounded-2xl border bg-card p-6 text-center lg:mx-auto lg:max-w-xl">
          <p className="text-lg font-semibold">What are you saving for?</p>
          <p className="text-sm text-muted-foreground">
            Add a goal and your investments, and the app shows if you&apos;ll
            get there on time.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/goals/new" className={buttonVariants()}>
              <Plus /> Add your first goal
            </Link>
            <Link
              href="/import"
              className={buttonVariants({ variant: "outline" })}
            >
              <FileUp /> Import a CAS statement
            </Link>
          </div>
        </div>
      ) : (
        <>
          <GoalsHero
            goals={goals}
            netWorth={{
              own: worth.assets,
              owe: worth.liabilities,
            }}
          />
          {goals.length > 0 && (
            <GoalsActions
              canUpdate={updatable.length > 0}
              className="lg:hidden"
            />
          )}
          {/* Phone: one column. Laptop: goals on the left (the main thing
              here), what you own, owe and haven't linked on the right. */}
          <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-6 lg:space-y-0">
            <div className="space-y-5">
              {goals.length > 0 ? (
                <GoalsOverview
                  goals={sortGoals(goals)}
                  investments={investments}
                  links={links}
                  today={today}
                  initialOpen={open ?? null}
                  repayments={repayments}
                />
              ) : (
                <div className="space-y-3 rounded-2xl border bg-card p-6 text-center">
                  <p className="font-semibold">No goals yet</p>
                  <Link href="/goals/new" className={buttonVariants()}>
                    <Plus /> Add a goal
                  </Link>
                </div>
              )}
              <OnMyMind items={mind} personal={personal} />
            </div>
            <div className="space-y-5">
              <section aria-labelledby="own-h" className="space-y-2">
                <h2 id="own-h" className="px-1 text-lg font-semibold">
                  What you own
                </h2>
                <PortfolioOverview
                  portfolio={portfolio}
                  investments={investments}
                  links={links}
                  lastImportAt={lastImportAt}
                  autoAdd={action === "add"}
                  initialCategory={initialCategory}
                />
              </section>
              <div className="empty:hidden">
                <OweList loans={loans} today={today} repayments={repayments} />
              </div>
              <div className="empty:hidden">
                <UnallocatedMoney
                  investments={investments}
                  links={links}
                  goals={goals}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
