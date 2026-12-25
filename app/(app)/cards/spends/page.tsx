import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { SpendingView } from "@/components/spending-view";
import { CARD_COLORS, type CardColor } from "@/lib/card-colors";
import { loadSpending } from "@/lib/spending-data";
import {
  monthKey,
  monthSpending,
  prevMonth,
  spendingMonths,
  spendingDetail,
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
  // Each card's slice in its own face colour. Ink is too dark for the
  // chart; it and cards without a colour use the chart colours.
  const cardColors = Object.fromEntries(
    data.cards.flatMap((c) =>
      c.color && c.color !== "ink" && c.color in CARD_COLORS
        ? [[c.id, CARD_COLORS[c.color as CardColor][0]]]
        : [],
    ),
  );
  return (
    <main className="page-wide space-y-4">
      <BackLink fallback="/cards" label="Status" />
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">Spending</h1>
      <SpendingView
        months={months}
        month={month}
        spending={now}
        note={spendingDetail(now, before, data.today)}
        running={month === current}
        cardColors={cardColors}
      />
    </main>
  );
}
