import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { CardCashback } from "@/components/card-cashback";
import { monthOf } from "@/lib/card-cashback";
import { loadCards, loadCashback } from "@/lib/data";

export const metadata: Metadata = { title: "Cashback" };

/** One card's cashback caps for a calendar month: used, earned, room left. */
export default async function CashbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ m?: string }>;
}) {
  const [{ id }, { m }, { cards, today }] = await Promise.all([
    params,
    searchParams,
    loadCards(),
  ]);
  const card = cards.find((c) => c.id === id);
  if (!card) notFound();
  const thisMonth = monthOf(today);
  // Past months only; anything else shows this month.
  const month = m && /^\d{4}-\d{2}$/.test(m) && m < thisMonth ? m : thisMonth;
  const { buckets, spends, cashbackReady } = await loadCashback(id, month);
  return (
    <main className="page-wide space-y-4">
      <BackLink fallback={`/cards/${id}`} label={card.label} />
      <CardCashback
        card={{ id: card.id, label: card.label }}
        buckets={buckets}
        spends={spends}
        month={month}
        thisMonth={thisMonth}
        today={today}
        ready={cashbackReady}
      />
    </main>
  );
}
