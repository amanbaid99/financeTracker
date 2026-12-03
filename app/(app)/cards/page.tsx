import type { Metadata } from "next";
import { MoneyBoard, type MilestoneSummary } from "@/components/money-board";
import { headlineMilestone, milestoneState, type Card } from "@/lib/cards";
import { loadBank, loadCards, loadLoans, loadSnapshot } from "@/lib/data";
import { cardEmis } from "@/lib/loans";
import { milestoneLabel } from "@/lib/milestone-label";
import { moneyStatus, type MoneyItem } from "@/lib/money-status";

export const metadata: Metadata = { title: "Status" };

/** Reached milestones, and the open one ending soonest across all cards. */
function summary(cards: Card[], today: string): MilestoneSummary {
  const states = cards.flatMap((c) =>
    c.milestones.map((m) => ({ card: c, s: milestoneState(m, today, c) })),
  );
  const next = headlineMilestone(states.map((x) => x.s));
  const owner = states.find((x) => x.s === next)?.card;
  return {
    reached: states.filter((x) => x.s.status === "achieved").length,
    total: states.length,
    next:
      next && owner && next.status !== "achieved"
        ? `${owner.label}: ${milestoneLabel(next)} ${Math.round(next.progress * 100)}%`
        : null,
    progress: next && owner && next.status !== "achieved" ? Math.min(1, next.progress) : null,
  };
}

/** The first page: Status, Debit, Credit and your cards. */
export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ do?: string }>;
}) {
  const [{ cards, today }, loans, bank, snap, { do: action }] = await Promise.all([
    loadCards(),
    loadLoans(),
    loadBank(),
    loadSnapshot(),
    searchParams,
  ]);
  // Money owed to you and other things to pay, typed on this page.
  const items: MoneyItem[] = (snap.runway_items ?? [])
    .filter((i) => !i.done && (i.kind === "owed_to_me" || i.kind === "to_pay"))
    .map((i) => ({
      id: i.id,
      kind: i.kind as MoneyItem["kind"],
      label: i.label,
      amount: i.amount,
      due: i.due,
    }));
  // EMIs of loans on a card are part of its bills but not milestone spend.
  const withEmis = cards.map((c) => ({ ...c, emiPerBill: cardEmis(loans, c.id, today) }));
  return (
    <main>
      <MoneyBoard
        cards={withEmis}
        status={moneyStatus({ cards: withEmis, loans, bank: bank.balance, items, today })}
        bankOn={bank.on}
        hasBank={bank.balance !== null}
        milestones={summary(withEmis, today)}
        today={today}
        action={action ?? null}
      />
    </main>
  );
}
