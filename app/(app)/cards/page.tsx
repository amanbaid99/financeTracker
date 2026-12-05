import type { Metadata } from "next";
import { MoneyBoard } from "@/components/money-board";
import { quietCards, quietWarning, syncWarning } from "@/lib/card-sync-health";
import {
  loadBank,
  loadCards,
  loadLoans,
  loadSnapshot,
  loadSyncHealth,
} from "@/lib/data";
import { moneyStatus, type MoneyItem } from "@/lib/money-status";

export const metadata: Metadata = { title: "Status" };

/** The first page: Status, Debit, Credit and your cards. */
export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ do?: string }>;
}) {
  const [{ cards, today }, loans, bank, snap, health, { do: action }] =
    await Promise.all([
      loadCards(),
      loadLoans(),
      loadBank(),
      loadSnapshot(),
      loadSyncHealth(),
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
  return (
    <main className="page-wide">
      <MoneyBoard
        cards={cards}
        status={moneyStatus({
          cards,
          loans,
          bank: bank.balance,
          items,
          today,
        })}
        bankOn={bank.on}
        hasBank={bank.balance !== null}
        today={today}
        action={action ?? null}
        syncWarning={
          (health ? syncWarning(health) : null) ??
          (health
            ? quietWarning(
                quietCards(
                  cards.map((c) => ({
                    label: c.label,
                    days: c.emailSpendDays ?? [],
                  })),
                  today,
                ),
              )
            : null)
        }
        canSyncNow={health?.canSyncNow ?? false}
      />
    </main>
  );
}
