import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { SpendingView } from "@/components/spending-view";
import { CARD_COLORS, type CardColor } from "@/lib/card-colors";
import {
  loanMatches,
  openCredits,
  paidBackBySpend,
  spendKey,
  suggestPaybacks,
  type PaybackSpend,
} from "@/lib/paybacks";
import { loadPersonal, loadSpending } from "@/lib/spending-data";
import {
  bigLimit,
  categoryAmounts,
  countedItems,
  daysInMonth,
  monthKey,
  monthLabel,
  oneOffs,
  prevMonth,
  toSort,
  topPlaces,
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
  // Money friends paid back (owner, 30 Dec 2026).
  const paid = paidBackBySpend(data.paybacks);
  const spends: PaybackSpend[] = [
    ...data.cardSpends.map((s) => ({
      source: "card" as const,
      id: s.id,
      name: s.merchant,
      amount: s.amount,
      date: s.date,
    })),
    ...data.bankSpends.map((s) => ({
      source: "bank" as const,
      id: s.id,
      name: s.party,
      amount: s.amount,
      date: s.date,
    })),
  ];
  const suggestions = suggestPaybacks({
    credits: data.credits,
    spends,
    paybacks: data.paybacks,
    self: data.self,
    today: data.today,
  });
  const inView = (d: string) =>
    range ? d >= range.from && d <= range.to : monthKey(d) === month;
  const byKey = new Map(spends.map((s) => [spendKey(s.source, s.id), s]));
  const creditById = new Map(data.credits.map((c) => [c.id, c]));
  const paidRows = data.paybacks.flatMap((p) => {
    const spend = p.spend && byKey.get(spendKey(p.spend.source, p.spend.id));
    const credit = creditById.get(p.creditId);
    if (!p.spend || !spend || !credit || !inView(spend.date)) return [];
    return [
      {
        creditId: p.creditId,
        from: credit.party?.trim() || "Someone",
        date: credit.date,
        amount: p.spend.amount,
        spendName: spend.name?.trim() || "No name",
        card: spend.source === "card",
      },
    ];
  });
  const now = range
    ? rangeSpending(
        range.from,
        range.to,
        data.cardSpends,
        data.bankSpends,
        data.cards,
        data.tags,
        data.self,
        paid,
      )
    : monthSpending(
        month,
        data.cardSpends,
        data.bankSpends,
        data.cards,
        data.tags,
        data.self,
        paid,
      );
  // Big one-offs, last month's categories, places, what to sort and spends
  // that went toward a loan from a person (owner, 31 Dec 2026).
  const limit = bigLimit(personal);
  const prev = prevMonth(month);
  const day = Number(data.today.slice(8, 10));
  const before =
    !range && withData.includes(prev)
      ? categoryAmounts(
          month === current
            ? // The same days of last month while this one runs.
              rangeSpending(
                `${prev}-01`,
                `${prev}-${String(Math.min(day, daysInMonth(prev))).padStart(2, "0")}`,
                data.cardSpends,
                data.bankSpends,
                data.cards,
                data.tags,
                data.self,
                paid,
              )
            : monthSpending(
                prev,
                data.cardSpends,
                data.bankSpends,
                data.cards,
                data.tags,
                data.self,
                paid,
              ),
        )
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
                  limit,
                )
              : personalCheck(now, personal, data.today, true, limit)
        }
        running={!range && month === current}
        suggestions={suggestions}
        paidRows={paidRows}
        credits={openCredits(data.credits, data.paybacks, data.self)}
        cardColors={cardColors}
        before={before}
        beforeLabel={monthLabel(prev).split(" ")[0].slice(0, 3)}
        bigLimit={limit}
        oneOffs={oneOffs(now, limit).list}
        toSort={toSort(now)}
        places={topPlaces(now)}
        loanSpends={loanMatches(data.repayments, countedItems(now))}
      />
    </main>
  );
}
