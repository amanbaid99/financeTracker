import type { Metadata } from "next";
import { CashbackCaps } from "@/components/cashback-caps";
import { ExtraMoney } from "@/components/extra-money";
import { FundUpdate } from "@/components/fund-update";
import { MoneyBoard } from "@/components/money-board";
import { sortGoals } from "@/lib/goal-summary";
import { syncWarning } from "@/lib/card-sync-health";
import { backupDue } from "@/lib/backup";
import { monthOf } from "@/lib/card-cashback";
import {
  loadBackupOn,
  loadBank,
  loadCards,
  loadCashbackCaps,
  loadGoals,
  loadLoans,
  loadPendingStatement,
  loadRepayments,
  loadSelfLoan,
  loadSnapshot,
  loadSyncHealth,
} from "@/lib/data";
import { moneyStatus, type MoneyItem } from "@/lib/money-status";
import { moneyLine } from "@/lib/money-lines";
import { loadSimpleBudget } from "@/lib/budget-ratio-data";
import { guiltFree, lastSalaryDay } from "@/lib/guilt-free";
import { salaryCameEarly } from "@/lib/payday";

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
    fundStatement,
    repayments,
    { budget },
    selfLoan,
  ] = await Promise.all([
    loadCards(),
    loadLoans(),
    loadBank(),
    loadSnapshot(),
    loadSyncHealth(),
    searchParams,
    loadBackupOn(),
    loadGoals(),
    loadPendingStatement(),
    loadRepayments(),
    loadSimpleBudget(),
    loadSelfLoan(),
  ]);
  const cashback = await loadCashbackCaps(monthOf(today));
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
  // The self loan is Credit too (owner, 31 Dec 2026): what the Budget owes
  // you, so big unplanned payments don't knock Overall down.
  if (selfLoan.left > 0)
    items.push({
      id: "self-loan",
      kind: "owed_to_me",
      label: "Self loan",
      amount: selfLoan.left,
      due: selfLoan.goal?.clearBy ?? null,
      self: true,
    });
  const status = moneyStatus({
    cards,
    loans,
    bank: bank.balance,
    items,
    today,
  });
  // What Status is short: the big number (Overall, or This month).
  const short = Math.max(0, -(status.afterAll ?? status.status));
  // Guilt-free until salary (owner, 31 Dec 2026): Cashflow (the bank less
  // bills, EMIs and other things due now), less card spends since salary,
  // less the least you need a day for every day to salary. Not Overall: it
  // takes off card spends the next salary pays and counts money owed to you
  // (the self loan included) that won't land before salary.
  const room =
    bank.balance === null
      ? null
      : guiltFree({
          cashflow: status.status,
          cards,
          today,
          floor: budget.dailyFloor,
          salaryOn: lastSalaryDay(bank.credits, today, budget.salary),
          cameEarly: salaryCameEarly(bank.credits, today, budget.salary),
        });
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
        fundUpdate={<FundUpdate statement={fundStatement} />}
        line={moneyLine(today)}
        payingBack={loans.filter((l) => l.onStatus && l.outstanding > 0)}
        repayments={repayments}
        room={room}
        selfLoan={selfLoan}
      />
    </main>
  );
}
