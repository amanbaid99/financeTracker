import type { Metadata } from "next";
import { ExtraMoney } from "@/components/extra-money";
import { FundUpdate } from "@/components/fund-update";
import { MoneyBoard } from "@/components/money-board";
import { sortGoals } from "@/lib/goal-summary";
import { syncWarning } from "@/lib/card-sync-health";
import {
  loadBank,
  loadCards,
  loadBudget,
  loadGoals,
  loadLoans,
  loadPendingStatement,
  loadSnapshot,
  loadSyncHealth,
} from "@/lib/data";
import { moneyStatus, type MoneyItem } from "@/lib/money-status";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import { cashflowTillSalary, DEFAULT_SIP_DAY } from "@/lib/cashflow";
import { emisAsLines, readSimpleBudget, settle } from "@/lib/simple-budget";

export const metadata: Metadata = { title: "Home" };

/** Home: one card with cashflow till salary and card bills. */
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
    { goals },
    fundStatement,
  ] = await Promise.all([
    loadCards(),
    loadLoans(),
    loadBank(),
    loadSnapshot(),
    loadSyncHealth(),
    searchParams,
    loadGoals(),
    loadPendingStatement(),
  ]);
  // What goes out on its own before the next salary (owner, 29 Dec 2026):
  // card bills, EMIs, SIPs on their day and Budget lines with a day.
  const { recordIncome, loanEmis } = await loadBudget();
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  const budget =
    sheet.plan && !sheet.error
      ? settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis))
      : null;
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
  // What Home is short: the cashflow till salary.
  const short = Math.max(0, -(cashflow?.left ?? 0));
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
        fundUpdate={<FundUpdate statement={fundStatement} />}
        cashflow={cashflow}
      />
    </main>
  );
}
