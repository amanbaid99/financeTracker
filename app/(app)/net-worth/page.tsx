import type { Metadata } from "next";
import Link from "next/link";
import { NetWorthHero } from "@/components/goals-hero";
import { OweList } from "@/components/owe-list";
import { OwnActions } from "@/components/own-actions";
import { PortfolioOverview } from "@/components/portfolio-overview";
import { UnallocatedMoney } from "@/components/unallocated-money";
import { UpdateButton } from "@/components/update-values";
import {
  loadCurrentNetWorth,
  loadGoals,
  loadLoans,
  loadRepayments,
  loadSnapshot,
} from "@/lib/data";
import { buildPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Net worth" };

/** Fund kinds a link can prefill when adding a holding (`?do=add&category=`). */
const PREFILL = [
  "liquid_fund",
  "short_debt_fund",
  "balanced_advantage",
  "equity_index",
];

/**
 * Net worth on its own page (owner, 28 Dec 2026): the total, what you own
 * (investments, money not linked to a goal), and what you owe (loans).
 */
export default async function NetWorthPage({
  searchParams,
}: {
  searchParams: Promise<{ do?: string; category?: string }>;
}) {
  const { do: action, category } = await searchParams;
  const [{ goals, investments, links, today }, snap, worth, loans, repayments] =
    await Promise.all([
      loadGoals(),
      loadSnapshot(),
      loadCurrentNetWorth(),
      loadLoans(),
      loadRepayments(),
    ]);
  const initialCategory =
    action === "add" && PREFILL.includes(category ?? "") ? category! : null;
  const portfolio = buildPortfolio(investments);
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
        Net worth
      </h1>
      {updatable.length > 0 && (
        <UpdateButton
          items={updatable}
          autoOpen={action === "update"}
          showButton={false}
        />
      )}
      <NetWorthHero own={worth.assets} owe={worth.liabilities} />
      {/* Phone: one column. Laptop: what you own on the left, what you owe
          on the right. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-5 lg:gap-6">
          <section aria-labelledby="own-h" className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 id="own-h" className="text-lg font-bold tracking-tight">
                What you own
              </h2>
              <OwnActions canUpdate={updatable.length > 0} />
            </div>
            {investments.length === 0 && (
              <p className="px-1 text-sm text-muted-foreground">
                Add your investments, or{" "}
                <Link href="/import" className="text-primary underline">
                  import a CAS statement
                </Link>
                .
              </p>
            )}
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
            <UnallocatedMoney
              investments={investments}
              links={links}
              goals={goals}
            />
          </div>
        </div>
        <div className="min-w-0">
          <OweList loans={loans} today={today} repayments={repayments} />
        </div>
      </div>
    </main>
  );
}
