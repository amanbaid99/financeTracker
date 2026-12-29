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
  loadBudget,
  loadGoals,
  loadLoans,
  loadPendingStatement,
  loadRepayments,
  loadSnapshot,
  loadSyncHealth,
} from "@/lib/data";
import { moneyStatus, type MoneyItem } from "@/lib/money-status";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import { cashflowTillSalary, DEFAULT_SIP_DAY } from "@/lib/cashflow";
import { emisAsLines, readSimpleBudget, settle } from "@/lib/simple-budget";
import { moneyLine } from "@/lib/money-lines";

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
  ]);
  // What goes out on its own before the next salary (owner, 29 Dec 2026):
  // card bills, EMIs, SIPs on their day and Budget lines with a day.
  const { recordIncome, loanEmis } = await loadBudget();
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  const budget =
    sheet.plan && !sheet.error
      ? settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis))
      : null;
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
  const status = moneyStatus({
    cards,
    loans,
    bank: bank.balance,
    items,
    today,
  });
  const cashflow =
    bank.balance === null
      ? null
      : cashflowTillSalary({
          bank: bank.balance,
          payables: status.payables,
          loans,
          budgetLines: (budget?.fixed ?? []).flatMap((f) =>
            f.day
              ? [{ id: f.id, name: f.name, amount: f.amount, day: f.day }]
              : [],
          ),
          sips: budget && budget.salary > 0 ? budget.save : 0,
          sipDay: budget?.sipDay ?? DEFAULT_SIP_DAY,
          sipStart: budget?.sipStart,
          today,
        });
  // What Status is short: the big number (Overall, or This month).
  const short = Math.max(0, -(status.afterAll ?? status.status));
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
        cashflow={cashflow}
      />
    </main>
  );
}
