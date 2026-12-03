// Home is switched off for now (3 Dec 2026): Cards is the first page.
// The "_home" folder is private, so Next.js doesn't route it; /today
// redirects to /cards (next.config.ts). To bring Home back, move this folder
// back to app/(app)/today, remove that redirect and restore the Home tab.
import type { Metadata } from "next";
import {
  CardBillNudge,
  HomeGoals,
  HomeMilestones,
  HomeSips,
  HomeStatus,
} from "@/components/home-sections";
import { NetWorthHero } from "@/components/net-worth-hero";
import { UpdatesDue } from "@/components/updates-due";
import {
  loadCards,
  loadLoans,
  loadCurrentNetWorth,
  loadBudget,
  loadGoals,
  loadNetWorthHistory,
  loadSnapshot,
} from "@/lib/data";
import {
  cardBillNudge,
  cardMilestones,
  homeStatus,
  netWorthChange,
  thisMonth,
  upcomingPayments,
} from "@/lib/home";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import { budgetSipAmount } from "@/lib/budget-sip-amount";
import { sipStatus, sipsByGoal } from "@/lib/budget-sips";
import { updatesDue } from "@/lib/updates";
import { debtOverview, type Loan } from "@/lib/loans";
import { monthYear } from "@/lib/goal-summary";

export const metadata: Metadata = { title: "Home" };

/** "Good morning" and so on, by the hour in India. */
function greeting(now = new Date()): string {
  const hour = new Date(now.getTime() + 5.5 * 3_600_000).getUTCHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "17% of loans repaid · debt-free by Jan 2037", both estimated. */
function debtLine(loans: Loan[], today: string): string | null {
  const d = debtOverview(loans, today);
  if (!d) return null;
  const parts = [
    d.progress !== null && `${Math.round(d.progress * 100)}% of loans repaid`,
    d.debtFree && !d.scheduledPayoff && `debt-free by ${monthYear(d.debtFree)}`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(" · ")} (estimated)` : null;
}

const DAY = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/**
 * Home, the monthly check-in: net worth, status, what to update this month,
 * goals, SIPs and card milestones.
 */
export default async function HomePage() {
  const [g, c, loans, worth, snapshot, b] = await Promise.all([
    loadGoals(),
    loadCards(),
    loadLoans(),
    loadCurrentNetWorth(),
    loadSnapshot(),
    loadBudget(),
  ]);
  const today = g.today;
  const change = netWorthChange(await loadNetWorthHistory(today), today);
  const snoozes = (snapshot.settings?.update_snoozes ?? {}) as Record<
    string,
    unknown
  >;
  const due = updatesDue({
    today,
    cards: c.cards,
    loans,
    lastCas: snapshot.settings?.last_cas_import_at ?? null,
    lastBalances:
      g.investments
        .map((i) => i.updatedAt ?? "")
        .sort()
        .at(-1) || null,
    hasFunds: g.investments.some(
      (i) => i.kind === "mutual_fund" || i.kind === "gold",
    ),
    hasHoldings: g.investments.length > 0,
    snoozes,
  });
  const payments = upcomingPayments(loans, today);
  const todo = thisMonth(due);
  const milestones = cardMilestones(c.cards, loans, today);
  // Your SIPs, as Budget shows them.
  const sheet = await loadBudgetSheet(
    b.budget.income || b.recordIncome,
    b.loanEmis,
  );
  const active = new Set(
    g.goals.filter((x) => x.status !== "reached" && !x.completed).map((x) => x.id),
  );
  const sipRows = (sheet.plan?.sips ?? []).filter(
    (r) => r.goalId && active.has(r.goalId),
  );
  const sips = sipStatus(
    sipRows,
    sheet.plan ? budgetSipAmount(sheet.plan, sheet.saved) : null,
  );
  const bills = cardBillNudge(c.cards, today);
  const status = homeStatus({
    payments,
    goals: g.goals,
    today,
  });

  return (
    <main className="space-y-4">
      <header className="space-y-0.5">
        <p className="text-sm text-muted-foreground">
          {DAY.format(new Date(`${today}T00:00:00Z`))}
        </p>
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {greeting()}
          </h1>
        </div>
      </header>
      <NetWorthHero
        own={worth.assets}
        owe={worth.liabilities}
        href="/assets"
        debtLine={debtLine(loans, today)}
        change={change}
      />
      <HomeStatus
        tone={status.tone}
        text={status.text}
        todo={todo.filter(i=>!i.optional).length + (bills ? 1 : 0)}
      />
      {bills && <CardBillNudge missing={bills.missing} month={bills.month} />}
      <UpdatesDue items={todo.filter(i=>!i.optional)} today={today} compact title="This month" />
      <HomeGoals
        goals={g.goals}
        today={today}
      />
      {g.goals.length > 0 && (
        <HomeSips
          assigned={sips.assigned}
          left={sips.left}
          over={sips.over}
          goals={sipsByGoal(sipRows).size}
          included={sheet.plan?.sipsIncluded !== false}
        />
      )}
      <HomeMilestones items={milestones} />

      <UpdatesDue items={todo.filter(i=>i.optional)} today={today} row title="Optional quarterly review"/>
    </main>
  );
}
