// Hidden for now with the AI portfolio review (see below).
// import { PortfolioReview } from "@/components/portfolio-review";
// import { resultSchema } from "@/lib/portfolio-review/checks";
import { FileUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PortfolioOverview } from "@/components/portfolio-overview";
import { PortfolioHoldings } from "@/components/portfolio-holdings";
import { UpdateButton } from "@/components/update-values";
import { buttonVariants } from "@/components/ui/button";
import {
  loadGoals,
  loadLoans,
  loadCurrentNetWorth,
  loadNetWorthHistory,
  loadRepayments,
  loadSnapshot,
} from "@/lib/data";
import { todayIST } from "@/lib/dates";
import { netWorthChange } from "@/lib/home";
import { OweList } from "@/components/owe-list";
import { NetWorthHero } from "@/components/net-worth-hero";
// import { AI_CONSENT_VERSION } from "@/lib/legal";
import { buildPortfolio } from "@/lib/portfolio";
import { UnallocatedMoney } from "@/components/unallocated-money";

export const metadata: Metadata = { title: "Net worth" };

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ do?: string; category?: string }>;
}) {
  const { do: action, category } = await searchParams;
  // Only the four kinds Home used to suggest can be prefilled from a link.
  const initialCategory =
    action === "add" &&
    [
      "liquid_fund",
      "short_debt_fund",
      "balanced_advantage",
      "equity_index",
    ].includes(category ?? "")
      ? category!
      : null;
  // One snapshot for everything here (shared with the layout).
  const [
    { investments, links, goals, today },
    snap,
    worth,
    loans,
    history,
    repayments,
  ] = await Promise.all([
    loadGoals(),
    loadSnapshot(),
    loadCurrentNetWorth(),
    loadLoans(),
    loadNetWorthHistory(todayIST()),
    loadRepayments(),
  ]);
  // "Up ₹X since 10 Nov": recorded net worth now against about a month ago.
  const change = netWorthChange(history, today);
  const importHistory = { data: snap.settings, error: null };
  // The AI portfolio review is hidden for now. To bring it back, uncomment
  // this (and the imports above) and pass review={reviewCard} below.
  // const review = { data: snap.review, error: null };
  // const aiEnabled = Boolean(
  //   snap.profile?.ai_enabled &&
  //     snap.ai_consent?.granted &&
  //     snap.ai_consent.version === AI_CONSENT_VERSION,
  // );
  // const parsedReview = resultSchema.safeParse(review.data?.result);
  // const reviewCard = (
  //   <PortfolioReview
  //     available={!review.error}
  //     enabled={review.data?.enabled ?? false}
  //     aiEnabled={aiEnabled}
  //     state={review.data?.state ?? "idle"}
  //     checkedAt={review.data?.checked_at ?? null}
  //     reviewedAt={review.data?.reviewed_at ?? null}
  //     result={parsedReview.success ? parsedReview.data : null}
  //   />
  // );
  const p = buildPortfolio(investments);
  const goalNames = new Map(goals.map((g) => [g.id, g.name]));
  // Every investment, with the goals it counts toward (if any).
  const updatable = investments.map((i) => ({
    investment: i,
    goals: links
      .filter((l) => l.investmentId === i.id)
      .map((l) => goalNames.get(l.goalId) ?? ""),
  }));

  if (p.holdings.length === 0) {
    return (
      <main className="space-y-5">
        {updatable.length > 0 && (
          <UpdateButton
            items={updatable}
            autoOpen={action === "update"}
            showButton={false}
          />
        )}
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Net worth</h1>
        </div>
        <div className="space-y-3 rounded-2xl border bg-card p-6 text-center">
          <p className="font-semibold">Nothing here yet</p>
          <p className="text-sm text-muted-foreground">
            Import a CAS statement, or add your investments and savings, to see
            everything you hold in one place.
          </p>
          <Link href="/import?from=portfolio" className={buttonVariants()}>
            <FileUp /> Import a CAS statement
          </Link>
        </div>
        <div className="overflow-hidden rounded-2xl border bg-card">
          <PortfolioHoldings
            autoAdd={action === "add"}
            initialCategory={initialCategory}
            holdings={[]}
            investments={investments}
            links={links}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="page-wide space-y-5">
      <div className="space-y-1">
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Net worth</h1>
        </div>
      </div>
      {updatable.length > 0 && (
        <UpdateButton
          items={updatable}
          autoOpen={action === "update"}
          showButton={false}
        />
      )}

      {/* Phone: one column in this order. Laptop: the summary across the
          top, what you own below it on the left (the main thing here), and
          what you owe and money not linked to a goal on the right. */}
      <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-6 lg:gap-y-8 lg:space-y-0">
        <div className="lg:col-span-2 lg:row-start-1">
          <NetWorthHero
            own={worth.assets}
            owe={worth.liabilities}
            label="Net worth summary"
            change={change}
            hideTitle
            wide
          />
        </div>
        <section
          aria-labelledby="own-h"
          className="space-y-2 lg:col-start-1 lg:row-span-2 lg:row-start-2"
        >
          <h2 id="own-h" className="px-1 text-lg font-semibold">
            What you own
          </h2>
          <PortfolioOverview
            portfolio={p}
            investments={investments}
            links={links}
            goals={goals}
            today={today}
            review={null}
            lastImportAt={
              importHistory.error
                ? null
                : (importHistory.data?.last_cas_import_at ?? null)
            }
            autoAdd={action === "add"}
            initialCategory={initialCategory}
          />
        </section>
        <div className="empty:hidden lg:col-start-2 lg:row-start-2">
          <OweList loans={loans} today={today} repayments={repayments} />
        </div>
        <div className="empty:hidden lg:col-start-2 lg:row-start-3">
          <UnallocatedMoney
            investments={investments}
            links={links}
            goals={goals}
          />
        </div>
      </div>
    </main>
  );
}
