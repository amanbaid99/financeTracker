import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { SpendingView } from "@/components/spending-view";
import { loadSpending } from "@/lib/spending-data";
import {
  monthKey,
  monthSpending,
  prevMonth,
  spendingMonths,
  spendingNote,
} from "@/lib/spending";

export const metadata: Metadata = { title: "Spending" };

/**
 * Where the month's money went: card spends by category (UPI payments from
 * the bank are UPI, unmatched merchants are Others) and by card. Opens on
 * this month; `?month=yyyy-mm` shows another month that has spends.
 */
export default async function SpendsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const [{ month: asked }, data] = await Promise.all([
    searchParams,
    loadSpending(),
  ]);
  const current = monthKey(data.today);
  const withData = spendingMonths(data.cardSpends, data.bankSpends);
  // This month first, then only months that have spends.
  const months = [current, ...withData.filter((m) => m !== current)];
  const month = asked && months.includes(asked) ? asked : current;
  const at = (m: string) =>
    monthSpending(m, data.cardSpends, data.bankSpends, data.cards);
  const now = at(month);
  const before = withData.includes(prevMonth(month))
    ? at(prevMonth(month))
    : null;
  return (
    <main className="page-wide space-y-4">
      <BackLink fallback="/cards" label="Status" />
      <h1 className="text-2xl font-semibold tracking-tight">Spending</h1>
      <SpendingView
        months={months}
        month={month}
        spending={now}
        note={spendingNote(now, before, data.today)}
      />
    </main>
  );
}
