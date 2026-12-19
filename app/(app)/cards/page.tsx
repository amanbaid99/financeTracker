import type { Metadata } from "next";
import { CashbackCaps } from "@/components/cashback-caps";
import { ExtraMoney } from "@/components/extra-money";
import { MoneyBoard } from "@/components/money-board";
import { sortGoals } from "@/lib/goal-summary";
import { syncWarning } from "@/lib/card-sync-health";
import { backupDue } from "@/lib/backup";
import { monthOf } from "@/lib/card-cashback";
import { safeToSpend } from "@/lib/safe-to-spend";
import { loadSpendInputs } from "@/lib/safe-to-spend-data";
import {
  loadBackupOn,
  loadBank,
  loadCards,
  loadCashbackCaps,
  loadGoals,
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
  const [
    { cards, today },
    loans,
    bank,
    snap,
    health,
    { do: action },
    backupOn,
    { goals },
  ] = await Promise.all([
    loadCards(),
    loadLoans(),
    loadBank(),
    loadSnapshot(),
    loadSyncHealth(),
    searchParams,
    loadBackupOn(),
    loadGoals(),
  ]);
  const [cashback, spend] = await Promise.all([
    loadCashbackCaps(monthOf(today)),
    loadSpendInputs(monthOf(today)),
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
  const status = moneyStatus({
    cards,
    loans,
    bank: bank.balance,
    items,
    today,
  });
  // What Status is short: Overall (EMIs not billed yet left out), or This
  // month until a card has an outstanding typed.
  const short = Math.max(0, -(status.afterAll ?? status.status));
  // Safe to spend leads Status: Personal minus card spends this month,
  // capped by the bank after bills when there's a balance.
  const safe = safeToSpend(
    spend.personal,
    spend.spent,
    bank.balance === null ? null : status.status,
  );
  return (
    <main className="page-wide">
      {/* I have extra money: the short first, then goals (Extra button). */}
      <ExtraMoney
        goals={sortGoals(goals)}
        short={short}
        autoOpen={action === "extra"}
      />
      <MoneyBoard
        cards={cards}
        status={status}
        bankOn={bank.on}
        hasBank={bank.balance !== null}
        bankEmail={{
          since: bank.since,
          out: bank.out,
          in: bank.in,
          active: bank.fromEmail,
          emailed: bank.emailed,
        }}
        today={today}
        action={action ?? null}
        syncWarning={health ? syncWarning(health) : null}
        canSyncNow={health?.canSyncNow ?? false}
        backupDue={backupDue(backupOn, today)}
        cashback={<CashbackCaps cards={cashback} />}
        safe={safe}
      />
    </main>
  );
}
