import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { SpendingView } from "@/components/spending-view";
import { CARD_COLORS, type CardColor } from "@/lib/card-colors";
import { loadPersonal, loadSpending } from "@/lib/spending-data";
import {
  monthKey,
  monthSpending,
  personalCheck,
  personalFor,
  rangeNote,
  rangeSpending,
  readRange,
  spendingMonths,
} from "@/lib/spending";

export const metadata: Metadata = { title: "Spending" };

/**
 * Where the month's money went (back 30 Dec 2026): card spends and UPI
 * payments by category, against the Personal you gave yourself on Budget.
 * Over it, the page says whether wants can cover it or Personal needs to
 * go up. Opens on this month; `?month=yyyy-mm` shows another month that has
 * spends, and `?from=yyyy-mm-dd&to=yyyy-mm-dd` any dates you pick.
 */
export default async function SpendsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; from?: string; to?: string }>;
}) {
  const [{ month: asked, from, to }, data, personal] = await Promise.all([
    searchParams,
    loadSpending(),
    loadPersonal(),
  ]);
  const current = monthKey(data.today);
  const withData = spendingMonths(data.cardSpends, data.bankSpends);
  // This month first, then only months that have spends.
  const months = [current, ...withData.filter((m) => m !== current)];
  const month = asked && months.includes(asked) ? asked : current;
  const range = readRange(from, to, data.today);
  const now = range
    ? rangeSpending(
        range.from,
        range.to,
        data.cardSpends,
        data.bankSpends,
        data.cards,
        data.tags,
        data.self,
      )
    : monthSpending(
        month,
        data.cardSpends,
        data.bankSpends,
        data.cards,
        data.tags,
        data.self,
      );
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
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Spending
      </h1>
      <SpendingView
        months={months}
        month={month}
        spending={now}
        range={range}
        today={data.today}
        note={range ? rangeNote(now, range.from, range.to) : null}
        check={
          personal === null
            ? null
            : range
              ? personalCheck(
                  now,
                  personalFor(personal, range.from, range.to),
                  data.today,
                  false,
                )
              : personalCheck(now, personal, data.today)
        }
        running={!range && month === current}
        cardColors={cardColors}
      />
    </main>
  );
}
