import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { CardDetail } from "@/components/card-detail";
import { loadCards, loadLoans } from "@/lib/data";
import { cardEmis } from "@/lib/loans";
import { moneyStatus } from "@/lib/money-status";

export const metadata: Metadata = { title: "Card" };

/** One card: its face, outstanding, bills, milestones and lounge visits. */
export default async function CardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { cards, today }, loans] = await Promise.all([
    params,
    loadCards(),
    loadLoans(),
  ]);
  const index = cards.findIndex((c) => c.id === id);
  if (index < 0) notFound();
  const card = { ...cards[index], emiPerBill: cardEmis(loans, id, today) };
  const mine = moneyStatus({ cards: [card], loans: [], bank: 0, today }).byCard[
    id
  ];
  return (
    <main className="space-y-4">
      <BackLink fallback="/cards" label="Status" />
      <CardDetail
        card={card}
        index={index}
        unpaid={mine.unpaid}
        due={mine.nextDue}
        today={today}
      />
    </main>
  );
}
