import { redirect } from "next/navigation";
import { FileUp, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GoalsHero } from "@/components/goals-hero";
import { GoalsOverview } from "@/components/goals-overview";
import { LoansToClose, OweList } from "@/components/owe-list";
import { OwnActions } from "@/components/own-actions";
import { PortfolioOverview } from "@/components/portfolio-overview";
import { UnallocatedMoney } from "@/components/unallocated-money";
import { UpdateButton } from "@/components/update-values";
import { buttonVariants } from "@/components/ui/button";
import {
  loadCurrentNetWorth,
  loadGoals,
  loadLoans,
  loadNetWorthSeries,
  loadRepayments,
  loadSnapshot,
} from "@/lib/data";
import { netWorthTrend } from "@/lib/net-worth-trend";
import { sortGoals } from "@/lib/goal-summary";
import { buildPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Goals" };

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
    history,
  ] = await Promise.all([
    loadGoals(),
    loadSnapshot(),
    loadCurrentNetWorth(),
    loadLoans(),
    loadRepayments(),
    loadNetWorthSeries(),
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
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Goals
      </h1>

      {updatable.length > 0 && (
        <UpdateButton
          items={updatable}
          autoOpen={action === "update"}
          showButton={false}
        />
      )}

      {goals.length === 0 && investments.length === 0 ? (
        <div className="space-y-3 rounded-2xl border bg-card p-6 text-center lg:max-w-xl">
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
            trend={netWorthTrend(history, today, {
              own: worth.assets,
              owe: worth.liabilities,
            })}
          />
          {/* Phone: one column, in the order given by max-lg:order-*. Laptop:
              goals and what you owe on the left, what you own and haven't
              linked on the right, so both sides end close together. The two
              wrappers disappear on a phone (display: contents). */}
          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-6">
            <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
              <div className="max-lg:order-1">
                {goals.length > 0 ? (
                  <GoalsOverview
                    goals={sortGoals(goals)}
                    investments={investments}
                    links={links}
                    today={today}
                    initialOpen={open ?? null}
                  />
                ) : (
                  <div className="space-y-3 rounded-2xl border bg-card p-6 text-center">
                    <p className="font-semibold">No goals yet</p>
                    <Link href="/goals/new" className={buttonVariants()}>
                      <Plus /> Add a goal
                    </Link>
                  </div>
                )}
              </div>
              <div className="empty:hidden max-lg:order-1">
                <LoansToClose
                  loans={loans}
                  today={today}
                  repayments={repayments}
                />
              </div>
              <div className="empty:hidden max-lg:order-3">
                <OweList loans={loans} today={today} repayments={repayments} />
              </div>
            </div>
            <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
              <section
                aria-labelledby="own-h"
                className="space-y-2 max-lg:order-2"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <h2 id="own-h" className="text-lg font-bold tracking-tight">
                    What you own
                  </h2>
                  <OwnActions canUpdate={updatable.length > 0} />
                </div>
                <PortfolioOverview
                  portfolio={portfolio}
                  investments={investments}
                  links={links}
                  lastImportAt={lastImportAt}
                  autoAdd={action === "add"}
                  initialCategory={initialCategory}
                />
              </section>
              <div className="empty:hidden max-lg:order-4">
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
