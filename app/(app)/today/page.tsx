import type { Metadata } from "next";
import { GuideButton } from "@/components/guides";
import {
  CardBillNudge,
  HomeGoals,
  HomeStatus,
} from "@/components/home-sections";
import { NetWorthHero } from "@/components/net-worth-hero";
import { UpdatesDue } from "@/components/updates-due";
import {
  loadCards,
  loadLoans,
  loadCurrentNetWorth,
  loadMoneyPlan,
  loadRunway,
  loadSnapshot,
} from "@/lib/data";
import {
  cardBillNudge,
  closeMilestone,
  emergencyMonths,
  homeStatus,
  thisMonth,
  upcomingPayments,
} from "@/lib/home";
import { homeNextUp } from "@/lib/home-cues";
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
 * Home: net worth, status, card bills to log, useful actions and focus goals.
 */
export default async function HomePage() {
  const [g, c, loans, worth, snapshot, runway] = await Promise.all([
    loadMoneyPlan(),
    loadCards(),
    loadLoans(),
    loadCurrentNetWorth(),
    loadSnapshot(),
    loadRunway(),
  ]);
  const today = g.today;
  const snoozes = (snapshot.settings?.update_snoozes ?? {}) as Record<
    string,
    unknown
  >;
  const due = updatesDue({
    today,
    cards: c.cards,
    loans,
    lastCas: snapshot.settings?.last_cas_import_at ?? null,
    hasFunds: g.investments.some(
      (i) => i.kind === "mutual_fund" || i.kind === "gold",
    ),
    snoozes,
  });
  const payments = upcomingPayments(loans, today);
  const todo = thisMonth({
    updates: homeNextUp(due, []),
    milestone: closeMilestone(c.cards, loans, today),
  });
  const bills = cardBillNudge(c.cards, today);
  const status = homeStatus({
    payments,
    goals: g.goals,
    today,
    between: runway.active,
  });
  const essentials = g.budget.costs + g.budget.emis;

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
          <GuideButton id="home" />
        </div>
      </header>
      <NetWorthHero
        own={worth.assets}
        owe={worth.liabilities}
        href="/assets"
        debtLine={debtLine(loans, today)}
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
        between={runway.active}
        emergencyMonths={emergencyMonths(g.goals, essentials)}
      />

      <UpdatesDue items={todo.filter(i=>i.optional)} today={today} row title="Optional quarterly review"/>
    </main>
  );
}
