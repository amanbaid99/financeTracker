import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { CardSwitcher } from "@/components/card-switcher";
import { CardDetail } from "@/components/card-detail";
import { cardEmis } from "@/lib/card-emis";
import { loadBank, loadCards, loadLoans, loadSyncHealth } from "@/lib/data";
import { moneyStatus } from "@/lib/money-status";

export const metadata: Metadata = { title: "Card" };

/** One card: its face, outstanding, EMIs, bills, milestones and lounge visits. */
export default async function CardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { cards, today }, health, loans, bank] = await Promise.all([
    params,
    loadCards(),
    loadSyncHealth(),
    loadLoans(),
    loadBank(),
  ]);
  const index = cards.findIndex((c) => c.id === id);
  if (index < 0) notFound();
  const card = cards[index];
  const mine = moneyStatus({ cards: [card], loans: [], bank: 0, today }).byCard[
    id
  ];
  const many = cards.length > 1;
  const prev = many ? cards[(index - 1 + cards.length) % cards.length] : null;
  const next = many ? cards[(index + 1) % cards.length] : null;
  return (
    <main className="page-wide space-y-4">
      <div className="flex items-center justify-between gap-2">
        <BackLink fallback="/cards" label="Status" />
        {prev && next && (
          <CardSwitcher
            prev={prev}
            next={next}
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
        prevId={prev?.id ?? null}
        nextId={next?.id ?? null}
        canSyncNow={health?.canSyncNow ?? false}
        emis={cardEmis(loans, id, today)}
        bank={bank.fromEmail ? null : bank.balance}
      />
    </main>
  );
}
