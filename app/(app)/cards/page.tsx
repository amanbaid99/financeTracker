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
import { loadCreditLoans } from "@/lib/loan-credit-data";
import { overallPace, spareForLoan } from "@/lib/personal-pace";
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
    household,
    salaryMonth,
    personalMonth,
    creditLoans,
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
    loadHousehold(),
    loadSalaryMonth(),
    // The pace can't load (no budget yet): the card simply leaves it out.
    loadPersonalMonth().catch(() => null),
    loadCreditLoans(),
    loadRepayments(),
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
  // Money above ₹1,000 a day till salary could go to a loan from your own
  // savings (one that carries money coming back): a suggestion only.
  const overall = status.afterAll ?? status.status;
  const pace = overallPace({
    overall,
    lastSalary: personalMonth?.lastSalary ?? null,
    today,
  });
  const selfLoan = loans.find((l) =>
    creditLoans.some((c) => c.id === l.id && c.itemId && l.outstanding > 0),
  );
  const spare = selfLoan
    ? spareForLoan({
        overall,
        daysLeft: pace.daysLeft,
        outstanding: selfLoan.outstanding,
      })
    : null;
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
        household={household}
        salaryMonth={<SalaryMonth state={salaryMonth} />}
        creditLoans={creditLoans}
        pace={pace}
        payingBack={loans.filter((l) => l.onStatus && l.outstanding > 0)}
        repayments={repayments}
        payLoan={selfLoan && spare ? { loan: selfLoan, amount: spare } : null}
      />
    </main>
  );
}
