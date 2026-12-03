import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { CardSwitcher } from "@/components/card-switcher";
import { CardDetail } from "@/components/card-detail";
import { loadCards } from "@/lib/data";
import { moneyStatus } from "@/lib/money-status";

export const metadata: Metadata = { title: "Card" };

/** One card: its face, outstanding, bills, milestones and lounge visits. */
export default async function CardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { cards, today }] = await Promise.all([params, loadCards()]);
  const index = cards.findIndex((c) => c.id === id);
  if (index < 0) notFound();
  const card = cards[index];
  const mine = moneyStatus({ cards: [card], loans: [], bank: 0, today }).byCard[
    id
  ];
  return (
    <main className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <BackLink fallback="/cards" label="Status" />
        {cards.length > 1 && (
          <CardSwitcher
            prev={cards[(index - 1 + cards.length) % cards.length]}
            next={cards[(index + 1) % cards.length]}
            position={index + 1}
            total={cards.length}
          />
        )}
      </div>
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
