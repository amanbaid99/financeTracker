"use client";

import {
  Coins,
  Banknote,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  HandCoins,
  House,
  Landmark,
  PieChart,
  Plus,
  Receipt,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { CardFace } from "@/components/card-face";
import { LoanManagement } from "@/components/loan-management";
import { HouseholdLogButton } from "@/components/household";
import { isSpend, momBalance, type HouseholdEntry } from "@/lib/household";
import { useCallback, useRef, useState } from "react";
import { BillSheet, useRun } from "@/components/bill-sheet";
import {
  CreditPaymentButton,
  SwipeToPay,
  emiPaidFrom,
  type Payment,
  CreditPaymentProvider,
} from "@/components/credit-payment";
import { MoneyInput } from "@/components/money-input";
import { QUICK_ACTION, useQuickAction } from "@/components/quick-add";
import { QuickButton } from "@/components/quick-button";
import { Sheet } from "@/components/sheet";
import { SimpleCardSheet } from "@/components/simple-card-sheet";
import { SyncNowButton } from "@/components/sync-now-button";
import { Button } from "@/components/ui/button";
import { useDayRefresh } from "@/components/use-day-refresh";
import { saveBankBalance } from "@/lib/bank-actions";
import type { BankMove } from "@/lib/bank-alerts";
import type { Bill, Card } from "@/lib/cards";
import type { Repayment } from "@/lib/data";
import { loanView, repaidBar, type Loan } from "@/lib/loans";
import { Progress } from "@/components/ui/progress";
import { clearParam } from "@/lib/clear-param";
import { todayIST } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";
import type { MoneyItem, MoneyStatus, Payable } from "@/lib/money-status";
import {
  deleteMoneyItem,
  saveMoneyItem,
  setMoneyItemDone,
} from "@/lib/money-item-actions";
import { Field } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { cn, EDITABLE } from "@/lib/utils";

const shortDate = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");
function dueText(
  due: string | null,
  today: string,
): { text: string; late: boolean } {
  if (!due) return { text: "No due date", late: false };
  if (due < today)
    return { text: `Overdue, was due ${shortDate(due)}`, late: true };
  if (due === today) return { text: "Due today", late: true };
  return { text: `Due ${shortDate(due)}`, late: false };
}

type SheetState =
  | { kind: "card"; card: Card | null }
  | { kind: "bill"; card: Card; bill: Bill | null }
  | { kind: "pick" }
  | { kind: "bank" }
  | { kind: "item"; itemKind: MoneyItem["kind"]; item: MoneyItem | null }
  | null;

/**
 * The first page, like the owner's sheet: Status (bank minus what's to pay),
 * Debit (unpaid card bills and this month's EMIs), Credit (the bank), the
 * cards with their bill and due days. Milestones are on each card's page. Card bills
 * aren't debt and the bank isn't an asset: neither touches net worth.
 */
export function MoneyBoard({
  cards,
  status,
  bankOn,
  hasBank,
  bankEmail = { since: [], out: 0, in: 0, active: false, emailed: false },
  today,
  action,
  syncWarning = null,
  canSyncNow = false,
  salaryMonth = null,
  backupDue = false,
  cashback = null,
  fundUpdate = null,
  line,
  loans = [],
  repayments = [],
  household = [],
}: {
  cards: Card[];
  /** Loans, for logging a payment on a monthly plan. */
  loans?: Loan[];
  /** Payments logged on loans with no EMI. */
  repayments?: Repayment[];
  /** Household logs and the account with Mom (lib/household.ts). */
  household?: HouseholdEntry[];
  status: MoneyStatus;
  bankOn: string | null;
  hasBank: boolean;
  /** Money in and out from the bank's alert emails since the balance was typed. */
  bankEmail?: {
    since: BankMove[];
    out: number;
    in: number;
    active: boolean;
    /** The balance itself came from the bank's daily balance email. */
    emailed: boolean;
  };
  today: string;
  action: string | null;
  /** Card spends from email need attention (script stopped, unknown card). */
  syncWarning?: string | null;
  /** The Gmail script's web app link is saved: show Sync now. */
  canSyncNow?: boolean;
  /** Salary month: start it when the salary lands, or Undo. */
  salaryMonth?: React.ReactNode;
  /** No backup yet, or the last one is a month old. */
  backupDue?: boolean;
  /** Cashback caps this month (server-rendered), under the summary. */
  cashback?: React.ReactNode;
  /** A CAS from email waiting for review (a small line with Review). */
  fundUpdate?: React.ReactNode;
  /** Today's line about money, in place of the page title. */
  line: string;
}) {
  useDayRefresh(today);
  // The big number: Overall, or This month until a card has an outstanding.
  const big = status.afterAll ?? status.status;
  const [sheet, setSheet] = useState<SheetState>(() => {
    if (action === "card" || (action === "bill" && cards.length === 0))
      return { kind: "card", card: null };
    if (action === "bill")
      return cards.length === 1
        ? { kind: "bill", card: cards[0], bill: null }
        : { kind: "pick" };
    if (action === "bank") return { kind: "bank" };
    if (action === "credit")
      return { kind: "item", itemKind: "owed_to_me", item: null };
    if (action === "to_pay")
      return { kind: "item", itemKind: "to_pay", item: null };
    return null;
  });
  const close = useCallback(() => {
    setSheet(null);
    clearParam("do");
  }, []);
  const pickBill = useCallback(
    () =>
      setSheet(
        cards.length === 0
          ? { kind: "card", card: null }
          : cards.length === 1
            ? { kind: "bill", card: cards[0], bill: null }
            : { kind: "pick" },
      ),
    [cards],
  );
  useQuickAction("bill", pickBill);
  useQuickAction(
    "card",
    useCallback(() => setSheet({ kind: "card", card: null }), []),
  );
  useQuickAction(
    "bank",
    useCallback(() => setSheet({ kind: "bank" }), []),
  );
  useQuickAction(
    "credit",
    useCallback(
      () => setSheet({ kind: "item", itemKind: "owed_to_me", item: null }),
      [],
    ),
  );
  useQuickAction(
    "to_pay",
    useCallback(
      () => setSheet({ kind: "item", itemKind: "to_pay", item: null }),
      [],
    ),
  );

  const editBill = (p: Payable) => {
    if (p.kind === "item") {
      setSheet({
        kind: "item",
        itemKind: "to_pay",
        item: {
          id: p.id,
          kind: "to_pay",
          label: p.name,
          amount: p.amount,
          due: p.due,
        },
      });
      return;
    }
    const card = cards.find((c) => c.id === p.cardId);
    const bill = card?.bills.find((b) => b.id === p.id);
    if (card && bill) setSheet({ kind: "bill", card, bill });
  };

  const payingBack = loans.flatMap((loan) => {
    if (loan.cardId || (loan.emi ?? 0) > 0) return [];
    const v = loanView(loan, today);
    if (v.closed || v.state.balance <= 0) return [];
    return [{ loan, balance: v.state.balance, bar: repaidBar(v, repayments) }];
  });

  const momNow = momBalance(household);
  const householdMonth = household
    .filter((e) => isSpend(e) && e.date.slice(0, 7) === today.slice(0, 7))
    .reduce((s, e) => s + e.amount, 0);

  // The same three actions (Credit and To pay are the + Add on each list): round buttons under the summary on a phone, small
  // buttons beside the title on a laptop.
  const quickActions = (compact: boolean) => (
    <>
      <QuickButton
        compact={compact}
        icon={Receipt}
        text="Add bill"
        label="Add a card bill"
        onClick={pickBill}
      />
      <QuickButton
        compact={compact}
        icon={Landmark}
        text="Bank"
        label="Update bank balance"
        onClick={() => setSheet({ kind: "bank" })}
      />
      <QuickButton
        compact={compact}
        icon={PieChart}
        text="Spending"
        label="Spending this month"
        href="/cards/spends"
      />
      <QuickButton
        compact={compact}
        icon={Coins}
        text="Extra money"
        label="I have extra money"
        onClick={() =>
          window.dispatchEvent(
            new CustomEvent(QUICK_ACTION, { detail: "extra" }),
          )
        }
      />
    </>
  );

  return (
    // With bank emails coming in, a bill payment already shows up as money
    // out, so don't offer to take it off the bank again.
    <CreditPaymentProvider hasBank={hasBank && !bankEmail.active}>
      <div className="space-y-5">
        {/* Laptop: the quick actions sit beside the title. */}
        <div className="flex items-center justify-between gap-4">
          {/* A line about money or learning instead of the title (owner,
              22 Dec 2026); the title stays for screen readers. */}
          <h1 className="sr-only">Status</h1>
          <p className="min-w-0 pr-10 pt-5 font-serif text-[1.75rem] italic leading-tight tracking-tight lg:pr-0 lg:pt-0 lg:text-4xl">
            {line}
          </p>
          <nav
            aria-label="Quick actions"
            className="hidden shrink-0 gap-2 whitespace-nowrap lg:flex"
          >
            {quickActions(true)}
          </nav>
        </div>
        {syncWarning && (
          <Link
            href="/settings"
            role="status"
            className="block rounded-2xl border border-warning/40 bg-warning-soft p-3 text-sm"
          >
            {syncWarning}{" "}
            <span className="text-primary underline">Settings</span>
          </Link>
        )}
        {fundUpdate}

        {/* Phone: one column. Laptop: the summary across the top, then what
            to pay beside what you have (the two halves of the summary), then
            the cards behind the bills. */}
        <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6 lg:gap-y-8 lg:space-y-0">
          {/* The big card, back to Overall (owner, 21 Dec 2026): credit
              (bank plus money coming back to you) after everything on your
              cards and other bills this month, card EMIs not billed yet left
              out and shown on the line below. Underneath: In your bank (tap
              to update), This month (bank minus what's due now) and
              Outstanding. This month until a card has an outstanding typed. */}
          <section
            aria-label="Status"
            className="hero-card rounded-[28px] p-6 lg:order-1 lg:col-span-2 lg:p-8"
          >
            <p className="text-sm text-hero-muted">
              {status.afterAll === null ? "This month" : "Overall"}
            </p>
            <StatusAmount value={big} className="text-[2.25rem] lg:text-5xl" />
            {status.afterAll !== null && status.emisAhead > 0 && (
              <p className="tabular mt-1 text-xs text-hero-muted">
                {formatINR(Math.abs(status.afterAll - status.emisAhead))}{" "}
                {status.afterAll - status.emisAhead < 0 ? "short" : "left"} with
                future EMIs
              </p>
            )}
            <dl className="tabular mt-5 flex items-end justify-between gap-4 border-t border-white/10 pt-4 text-sm">
              <div>
                <dt className="text-xs">
                  <button
                    type="button"
                    className="press text-left text-hero-muted underline decoration-white/30 underline-offset-4"
                    onClick={() => setSheet({ kind: "bank" })}
                  >
                    In your bank
                  </button>
                </dt>
                <dd className="font-medium">
                  {formatINR(status.bank)}
                  {(!hasBank || !bankOn) && (
                    <span className="block text-xs font-normal text-hero-muted/80">
                      Not added yet
                    </span>
                  )}
                </dd>
              </div>
              {status.afterAll !== null &&
                status.afterAll !== status.status && (
                  <div className="text-center">
                    <dt className="text-xs text-hero-muted">This month</dt>
                    <dd className="font-medium">
                      {formatINR(Math.abs(status.status))}{" "}
                      <span className="text-hero-muted">
                        {status.status < 0 ? "short" : "left"}
                      </span>
                    </dd>
                  </div>
                )}
              {status.afterAll !== null && (
                <div className="text-right">
                  <dt className="text-xs text-hero-muted">Outstanding</dt>
                  <dd className="font-medium">
                    {formatINR(
                      status.credit - status.afterAll - status.payingBack,
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </section>
          {big < 0 && (
            <p
              role="status"
              className="rounded-2xl bg-warning-soft p-3 text-sm text-warning lg:order-1 lg:col-span-2"
            >
              Go easy on the cards until there&apos;s more in the bank.
            </p>
          )}

          {/* Paying back (owner, 20 Dec 2026): each loan with no EMI, like
              money owed to family, as one small row with its progress and
              Log, so things bought toward it are quick to add. What's left
              counts in Overall (owner, 21 Dec 2026), so each payment logged
              brings it down, but not in Outstanding, which is cards and bills. Not in This month: it isn't due. */}
          {salaryMonth}

          {/* Household (owner, 24 Dec 2026): where you and Mom stand and
              this month's home spends, Log, and the page with the rest. */}
          {household.length > 0 && (
            <section
              aria-label="Household"
              className="surface-card rounded-3xl border border-border/60 bg-card px-4 lg:order-1 lg:col-span-2"
            >
              <div className="flex items-center gap-3 py-3">
                <Link
                  href="/cards/household"
                  className="press flex min-w-0 flex-1 items-center gap-3"
                  aria-label="Open Household"
                >
                  <RowIcon icon={House} />
                  {/* Left: name and this month's spends. Right: what's owed
                      either way, when anything is. Tap opens the page. */}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">Household</span>
                    <span className="tabular block text-xs text-muted-foreground">
                      {formatINR(householdMonth)} this month
                    </span>
                  </span>
                  {momNow !== 0 && (
                    <span className="shrink-0 text-right">
                      <span
                        className={cn(
                          "tabular block text-sm font-semibold",
                          momNow > 0 && "text-success",
                        )}
                      >
                        {formatINR(Math.abs(momNow))}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {momNow < 0 ? "owed to Mom" : "Mom owes you"}
                      </span>
                    </span>
                  )}
                </Link>
                <HouseholdLogButton entries={household} today={today} />
              </div>
            </section>
          )}

          {payingBack.length > 0 && (
            <section
              aria-label="Paying back"
              className="surface-card rounded-3xl border border-border/60 bg-card px-4 lg:order-1 lg:col-span-2"
            >
              <ul className="divide-y">
                {payingBack.map(({ loan, balance, bar }) => (
                  <li key={loan.id} className="flex items-center gap-3 py-3">
                    <RowIcon icon={HandCoins} />
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 break-words text-sm font-medium">
                          {loan.name}
                        </span>
                        <span className="tabular shrink-0 text-sm font-semibold">
                          {formatINR(balance)} left
                        </span>
                      </span>
                      {bar && (
                        <Progress
                          className="h-1.5"
                          value={(bar.repaid / bar.of) * 100}
                          tone="neutral"
                          label={`${loan.name} repaid`}
                        />
                      )}
                      <span className="tabular block text-xs text-muted-foreground">
                        {bar
                          ? `${formatINR(bar.repaid)} repaid of ${formatINR(bar.of)}`
                          : "Nothing logged yet"}
                      </span>
                    </span>
                    <LoanManagement
                      loan={loan}
                      today={today}
                      log={repayments.filter((r) => r.loanId === loan.id)}
                      buttonLabel="Log"
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Cashback caps this month, just under the summary. */}
          {cashback}

          {/* Quick actions, instead of add rows in each list. */}
          <nav
            aria-label="Quick actions"
            className="grid grid-cols-4 gap-2 lg:hidden"
          >
            {quickActions(false)}
          </nav>

          {/* Your cards: swipe through the faces, tap one to open it. */}
          <section
            aria-labelledby="cards-title"
            className="space-y-2 lg:order-4 lg:col-span-2"
          >
            <div className="flex flex-wrap items-center gap-x-1 px-1">
              <h2 id="cards-title" className="mr-auto text-lg font-semibold">
                Your cards
              </h2>
              {/* Add a card is off for now (owner, 21 Dec 2026): Sync now
                  takes its place. */}
              {canSyncNow && <SyncNowButton />}
            </div>
            {cards.length === 0 ? (
              <div className="surface-card space-y-2 rounded-3xl border border-dashed border-border bg-card p-6 text-center">
                <CreditCard
                  className="mx-auto size-8 text-primary"
                  aria-hidden
                />
                <p className="text-sm text-muted-foreground">
                  Add your cards with their bill and due days.
                </p>
              </div>
            ) : (
              <CardRail count={cards.length}>
                {cards.map((c, i) => {
                  const mine = status.byCard[c.id] ?? {
                    unpaid: 0,
                    nextDue: null,
                  };
                  return (
                    <li
                      key={c.id}
                      className="w-[80%] max-w-80 shrink-0 snap-start lg:w-[calc((100%-1.5rem)/3)] lg:max-w-none"
                    >
                      <CardFace
                        card={c}
                        index={i}
                        unpaid={mine.unpaid}
                        due={mine.nextDue}
                        today={today}
                      />
                    </li>
                  );
                })}
              </CardRail>
            )}
          </section>

          {/* Due this month: everything to pay, soonest first. Card bills
              are listed for their dates but already counted in On your
              cards. */}
          <section
            aria-labelledby="debit-title"
            className="space-y-2 lg:order-2"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 id="debit-title" className="text-lg font-semibold">
                Due this month
              </h2>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-11"
                aria-label="Add something to pay"
                onClick={() =>
                  setSheet({ kind: "item", itemKind: "to_pay", item: null })
                }
              >
                <Plus className="size-4" aria-hidden />
                Add
              </Button>
            </div>
            <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
              {status.payables.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  Nothing to pay right now. Add a bill when a statement comes
                  in.
                </p>
              ) : (
                <ul className="divide-y" aria-label="To pay">
                  {status.payables.map((p) => {
                    const d = dueText(p.due, today);
                    const payment: Payment =
                      p.kind === "bill"
                        ? {
                            kind: "bill",
                            id: p.id,
                            label: `${p.name} bill`,
                            amount: p.amount,
                          }
                        : p.kind === "item"
                          ? { kind: "item", id: p.id, label: p.name }
                          : {
                              kind: "emi",
                              id: p.id,
                              date: p.due!,
                              label: `${p.name} EMI`,
                            };
                    const paidFrom = emiPaidFrom(payment);
                    return (
                      <SwipeToPay
                        key={p.key}
                        payment={payment}
                        className="flex items-center gap-3 py-3"
                      >
                        <RowIcon
                          icon={
                            p.kind === "bill"
                              ? CreditCard
                              : p.kind === "emi"
                                ? Banknote
                                : Receipt
                          }
                        />
                        <button
                          type="button"
                          className="press min-w-0 flex-1 text-left disabled:cursor-default"
                          disabled={p.kind === "emi"}
                          onClick={() => editBill(p)}
                          aria-label={
                            p.kind === "emi"
                              ? undefined
                              : `Edit ${p.name}${p.kind === "bill" ? " bill" : ""}`
                          }
                        >
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0 break-words text-sm font-medium">
                              {p.name}
                            </span>
                            <span
                              className={cn(
                                "tabular shrink-0 text-sm font-semibold",
                                p.kind !== "emi" && EDITABLE,
                              )}
                            >
                              {formatINR(p.amount)}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {p.detail} ·{" "}
                            <span
                              className={cn(
                                d.late && "font-medium text-danger",
                              )}
                            >
                              {d.text}
                            </span>
                          </span>
                          {paidFrom && (
                            <span className="block text-xs text-muted-foreground">
                              {paidFrom}
                            </span>
                          )}
                        </button>
                        <CreditPaymentButton payment={payment} />
                      </SwipeToPay>
                    );
                  })}
                </ul>
              )}
              {status.bills.count > 0 && (
                <p className="border-t py-3 text-xs text-muted-foreground">
                  Card bills are already counted in Outstanding.
                </p>
              )}
            </div>
          </section>

          {/* Coming back to you: money people owe you. Counted in the big
              card; Got it when it lands (the bank balance does the rest). */}
          <section
            aria-labelledby="credit-title"
            className="space-y-2 lg:order-3"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 id="credit-title" className="text-lg font-semibold">
                Coming back to you
              </h2>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-11"
                aria-label="Add money coming back to you"
                onClick={() =>
                  setSheet({ kind: "item", itemKind: "owed_to_me", item: null })
                }
              >
                <Plus className="size-4" aria-hidden />
                Add
              </Button>
            </div>
            <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
              {status.momOwes > 0 && (
                <div className="flex items-center gap-3 border-b py-3 last:border-b-0">
                  <RowIcon icon={House} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">Mom</span>
                    <span className="block text-xs text-muted-foreground">
                      Off her next monthly money
                    </span>
                  </span>
                  <span className="tabular text-sm font-semibold">
                    {formatINR(status.momOwes)}
                  </span>
                  <HouseholdLogButton
                    entries={household}
                    today={today}
                    settle={status.momOwes}
                  />
                </div>
              )}
              {status.owed.length === 0 ? (
                status.momOwes > 0 ? null : (
                  <p className="py-4 text-sm text-muted-foreground">
                    Paid for someone? Add what they owe you here.
                  </p>
                )
              ) : (
                <ul className="divide-y" aria-label="Coming back">
                  {status.owed.map((i) => (
                    <OwedRow
                      key={i.id}
                      item={i}
                      onEdit={() =>
                        setSheet({
                          kind: "item",
                          itemKind: "owed_to_me",
                          item: i,
                        })
                      }
                    />
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
        {/* The monthly backup reminder sits at the end, so it doesn't push
            the big card down (owner, 22 Dec 2026). */}
        {backupDue && (
          <Link
            href="/settings#backup"
            className="block rounded-2xl border border-border/60 bg-card p-3 text-sm"
          >
            Time for this month&apos;s backup.{" "}
            <span className="text-primary underline">Download it</span>
          </Link>
        )}
      </div>

      {sheet?.kind === "card" && (
        <SimpleCardSheet
          card={sheet.card}
          index={cards.length}
          onClose={close}
          onSaved={() => {}}
        />
      )}
      {sheet?.kind === "bill" && (
        <BillSheet
          card={sheet.card}
          bill={sheet.bill}
          today={today}
          bank={hasBank && !bankEmail.active ? status.bank : null}
          onClose={close}
        />
      )}
      {sheet?.kind === "item" && (
        <ItemSheet
          itemKind={sheet.itemKind}
          item={sheet.item}
          onClose={close}
        />
      )}
      {sheet?.kind === "bank" && (
        <BankSheet
          balance={hasBank ? status.bank : null}
          email={bankEmail}
          onClose={close}
        />
      )}
      {sheet?.kind === "pick" && (
        <Sheet title="Which card's bill?" onClose={close}>
          <ul className="space-y-2">
            {cards.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() =>
                    setSheet({ kind: "bill", card: c, bill: null })
                  }
                  className="press flex min-h-11 w-full items-center gap-3 rounded-xl border p-3 text-left hover:border-primary"
                >
                  <CreditCard className="size-5 text-primary" aria-hidden />
                  <span className="font-medium">{c.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </CreditPaymentProvider>
  );
}

function BankSheet({
  balance,
  email,
  onClose,
}: {
  balance: number | null;
  email: { since: BankMove[] };
  onClose: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(balance);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Bank balance" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveBankBalance(amount ?? 0));
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">
            What&apos;s in the bank today
          </span>
          <MoneyInput
            aria-label="Amount in the bank"
            value={amount}
            onChange={setAmount}
            required
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Not counted in net worth, because it goes in and out every month. Your
          bank&apos;s daily balance email sets it each morning (the combined
          balance), and payments from its emails come off it in between.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
      {email.since.length > 0 && (
        <div className="mt-5 space-y-1">
          <h3 className="text-sm font-semibold">
            From your bank&apos;s emails
          </h3>
          <ul className="divide-y" aria-label="Bank payments from email">
            {email.since.map((m) => (
              <li
                key={m.id}
                className="flex items-baseline justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <span className="block break-words">
                    {m.party ?? (m.kind === "debit" ? "Paid" : "Received")}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(todayIST(new Date(m.at)))}
                  </span>
                </span>
                <span
                  className={cn(
                    "tabular shrink-0 font-medium",
                    m.kind === "credit" && "text-success",
                  )}
                >
                  {m.kind === "debit" ? "−" : "+"}
                  {formatINR(m.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}

function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Icon className="size-[18px]" aria-hidden />
    </span>
  );
}

/** Money owed to you (Credit) or something else to pay (Debit). */
function ItemSheet({
  itemKind,
  item,
  onClose,
}: {
  itemKind: MoneyItem["kind"];
  item: MoneyItem | null;
  onClose: () => void;
}) {
  const owed = itemKind === "owed_to_me";
  const [label, setLabel] = useState(item?.label ?? "");
  const [amount, setAmount] = useState<number | null>(item?.amount ?? null);
  const [due, setDue] = useState(item?.due ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet
      title={
        item
          ? `Update ${item.label}`
          : owed
            ? "Money coming back"
            : "Something to pay"
      }
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveMoneyItem({
              id: item?.id ?? null,
              kind: itemKind,
              label,
              amount: amount ?? 0,
              due: due || null,
            }),
          );
        }}
      >
        <Field label={owed ? "What is it" : "What for"} htmlFor="i-label">
          <Input
            id="i-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={60}
            placeholder={
              owed ? "e.g. Friend owes me for dinner" : "e.g. Rent share"
            }
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" htmlFor="i-amount">
            <MoneyInput
              id="i-amount"
              value={amount}
              onChange={setAmount}
              required
            />
          </Field>
          <Field
            label={owed ? "Expected by (optional)" : "Due by (optional)"}
            htmlFor="i-due"
          >
            <Input
              id="i-due"
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">
          {owed
            ? "Counts in Overall on Status right away. Tap Got it when it lands in your bank."
            : "Comes off This month until you mark it paid. Your bank balance isn't changed."}
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {item && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "ghost"}
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? run(() => deleteMoneyItem(item.id))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Tap again to remove" : owed ? "Remove" : "Delete"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

/** "₹30,281 left" in green, or "₹61,009 short" in red. */
function StatusAmount({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  return (
    <p
      data-testid="status-amount"
      className={cn(
        "tabular mt-1 break-words font-semibold leading-tight tracking-tight",
        value < 0 ? "text-hero-danger" : "text-hero-accent",
        className,
      )}
    >
      <span className="whitespace-nowrap">{formatINR(Math.abs(value))}</span>{" "}
      <span className="text-[0.4em] font-medium">
        {value < 0 ? "short" : "left"}
      </span>
    </p>
  );
}

/** Money someone owes you: tap to change it, Got it when it lands. */
function OwedRow({ item, onEdit }: { item: MoneyItem; onEdit: () => void }) {
  const { pending, run, errorText } = useRun();
  return (
    <li className="flex items-center gap-3 py-3">
      <RowIcon icon={HandCoins} />
      <button
        type="button"
        className="press min-w-0 flex-1 text-left"
        aria-label={`Update ${item.label}`}
        onClick={onEdit}
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 break-words text-sm font-medium">
            {item.label}
          </span>
          <span
            className={cn("tabular shrink-0 text-sm font-semibold", EDITABLE)}
          >
            {formatINR(item.amount)}
          </span>
        </span>
        {item.due && (
          <span className="block text-xs text-muted-foreground">
            Expected {shortDate(item.due)}
          </span>
        )}
        {errorText}
      </button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="shrink-0"
        disabled={pending}
        aria-label={`Got ${item.label} back`}
        onClick={() => run(() => setMoneyItemDone({ id: item.id, done: true }))}
      >
        {pending ? "Saving…" : "Got it"}
      </Button>
    </li>
  );
}

/**
 * The card faces in one row you slide through. On a phone you swipe; from
 * 1024px three fit side by side, with arrows to slide to the rest.
 */
function CardRail({
  count,
  children,
}: {
  count: number;
  children: React.ReactNode;
}) {
  const rail = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: count <= 3 });
  const onScroll = () => {
    const el = rail.current;
    if (!el) return;
    setEdge({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  };
  const slide = (dir: 1 | -1) =>
    rail.current?.scrollBy({
      left: dir * rail.current.clientWidth,
      behavior: "smooth",
    });
  return (
    <div className="relative">
      <ul
        ref={rail}
        aria-label="Card faces"
        onScroll={onScroll}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {children}
      </ul>
      {count > 3 && (
        <>
          <RailArrow
            side="left"
            hidden={edge.start}
            onClick={() => slide(-1)}
          />
          <RailArrow side="right" hidden={edge.end} onClick={() => slide(1)} />
        </>
      )}
    </div>
  );
}

function RailArrow({
  side,
  hidden,
  onClick,
}: {
  side: "left" | "right";
  hidden: boolean;
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={side === "left" ? "Earlier cards" : "More cards"}
      onClick={onClick}
      tabIndex={hidden ? -1 : 0}
      aria-hidden={hidden}
      className={`absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md transition-opacity hover:bg-muted lg:flex ${
        side === "left" ? "-left-5" : "-right-5"
      } ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
