import type { Metadata } from "next";
import { momBalance } from "@/lib/household";
import { loadHousehold } from "@/lib/household-data";
import { SalaryMonth } from "@/components/salary-month";
import { loadSalaryMonth } from "@/lib/salary-month-data";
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
  loadSnapshot,
  loadSyncHealth,
} from "@/lib/data";
import { moneyStatus, type MoneyItem } from "@/lib/money-status";
import { moneyLine } from "@/lib/money-lines";
import { personalPace } from "@/lib/personal-pace";
import { loadPersonalMonth } from "@/lib/wish-plan-data";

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
    household,
    salaryMonth,
    personalMonth,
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
    loadHousehold(),
    loadSalaryMonth(),
    // The pace can't load (no budget yet): the card simply leaves it out.
    loadPersonalMonth().catch(() => null),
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
  const status = moneyStatus({
    cards,
    loans,
    bank: bank.balance,
    items,
    mom: momBalance(household),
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
        loans={loans}
        repayments={repayments}
        household={household}
        salaryMonth={<SalaryMonth state={salaryMonth} />}
        pace={
          personalMonth?.hasBudget
            ? personalPace({
                personal: personalMonth.personal,
                spent: personalMonth.spentSinceSalary,
                lastSalary: personalMonth.lastSalary,
                today,
                usual: personalMonth.avgSpend,
              })
            : null
        }
      />
    </main>
  );
}
