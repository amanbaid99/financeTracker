"use client";

import {
  Coins,
  Banknote,
  CreditCard,
  HandCoins,
  Users,
  Landmark,
  PieChart,
  Plus,
  Receipt,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { CardFace } from "@/components/card-face";
import { useCallback, useState } from "react";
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
import { clearParam } from "@/lib/clear-param";
import { LoanRow } from "@/components/owe-list";
import type { Repayment } from "@/lib/data";
import { loanView, type Loan } from "@/lib/loans";
import { todayIST } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";
import type { MoneyItem, MoneyStatus, Payable } from "@/lib/money-status";
import type { GuiltFree } from "@/lib/guilt-free";
import {
  deleteMoneyItem,
  saveMoneyItem,
  setMoneyItemDone,
} from "@/lib/money-item-actions";
import { Field } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { cn, EDITABLE } from "@/lib/utils";
import { SelfLoanSheet } from "@/components/self-loan-sheet";
import type { SelfLoan } from "@/lib/self-loan";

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
  | { kind: "self" }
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
  backupDue = false,
  cashback = null,
  fundUpdate = null,
  line,
  payingBack = [],
  selfLoan = null,
  repayments = [],
  room = null,
}: {
  /** What's free a day until salary; null without a bank balance. */
  room?: GuiltFree | null;
  /** Loans switched to Show on Status: their progress, under the card. */
  payingBack?: Loan[];
  /** The self loan's log, for its sheet. */
  selfLoan?: SelfLoan | null;
  /** Payments logged on loans with no EMI, for their sheets. */
  repayments?: Repayment[];
  cards: Card[];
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
  // The big number: Overall, or Cashflow until a card has an outstanding.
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

  // The quick actions (Credit and To pay are the + Add on each list): round buttons under the summary on a phone, small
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
      {/* From 1280px the sidebar lists Spending under Status. */}
      <span className="contents xl:hidden">
        <QuickButton
          compact={compact}
          icon={PieChart}
          text="Spending"
          label="Spending this month"
          href="/cards/spends"
        />
      </span>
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
          <p className="min-w-0 pr-10 pt-5 font-serif text-[1.75rem] italic leading-tight tracking-tight lg:pr-0 lg:pt-0 xl:text-4xl">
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

        {/* Phone: one column, in the order given by max-lg:order-*. Laptop
            (owner, 25 Dec 2026): a main column with the summary and what's due,
            a side column with the small things, then the cards in a row. The
            two wrappers disappear on a phone (display: contents). */}
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            {/* The big card, back to Overall (owner, 21 Dec 2026): credit
                (bank plus money coming back to you) after everything on your
                cards and other bills this month, card EMIs not billed yet left
                out and shown on the line below. Underneath: In your bank (tap
                to update), Cashflow (bank minus what's due now) and
                Outstanding. Cashflow until a card has an outstanding typed. */}
            <section
              aria-label="Status"
              className="hero-card rounded-[28px] p-6 max-lg:order-1 lg:p-8"
            >
              {/* Guilt-free until salary leads (owner, 31 Dec 2026): what's
                  left after bills due now, card spends since salary and the
                  least you need a day for every day to salary. Overall moves
                  to the row below. Without a bank balance: Overall, as before. */}
              {room ? (
                <>
                  <p className="text-sm text-hero-muted">
                    Guilt-free until {shortDate(room.payday)}
                  </p>
                  {/* Never below ₹0 (owner, 1 Jan 2027): red at ₹0, and
                      the line says what food and travel is short. */}
                  <StatusAmount
                    value={room.short > 0 ? -1 : room.left}
                    display={formatINR(room.left)}
                    signed={false}
                    className="text-[31px] lg:text-[43px]"
                  />
                  <p
                    role="status"
                    data-testid="day-amount"
                    data-low={room.short > 0 ? "true" : undefined}
                    className={cn(
                      "tabular mt-1 text-sm lg:text-base",
                      room.short > 0 ? "text-hero-negative" : "text-hero-muted",
                    )}
                  >
                    {room.short > 0 ? (
                      <>
                        <span className="font-semibold">
                          −{formatINR(room.short)}
                        </span>{" "}
                        short for food and travel
                      </>
                    ) : room.floor ? (
                      <>
                        <span className="font-semibold">
                          {formatINR(room.kept)}
                        </span>{" "}
                        saved for food and travel
                      </>
                    ) : (
                      "Set the least you need a day on Budget"
                    )}
                  </p>
                  {/* Guilt-free a day until salary (owner, 1 Jan 2027). */}
                  {room.left > 0 && (
                    <p
                      data-testid="guilt-free-day"
                      className="tabular text-sm text-hero-muted lg:text-base"
                    >
                      <span className="font-semibold text-hero-foreground">
                        {formatINR(Math.floor(room.left / room.days))} a day
                      </span>{" "}
                      guilt-free for {room.days}{" "}
                      {room.days === 1 ? "day" : "days"}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm text-hero-muted">
                    {status.afterAll === null ? "Cashflow" : "Overall"}
                  </p>
                  <StatusAmount
                    value={big}
                    signed={status.afterAll === null}
                    className="text-[31px] lg:text-[43px]"
                  />
                </>
              )}
              <dl
                className={cn(
                  "tabular mt-5 border-t border-white/10 pt-4 text-sm lg:text-base",
                  room
                    ? "grid grid-cols-2 gap-x-4 gap-y-3 lg:flex lg:gap-14"
                    : "flex items-end justify-between gap-4 lg:justify-start lg:gap-14",
                )}
              >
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
                {/* Cashflow: the bank less bills due (owner, 1 Jan 2027),
                    to see when to move money in from a liquid fund. */}
                {room && (
                  <div className="text-right lg:text-left">
                    <dt className="text-xs text-hero-muted">Cashflow</dt>
                    <dd
                      data-testid="cashflow"
                      className={cn(
                        "font-medium",
                        status.status < 0 && "text-hero-negative",
                      )}
                    >
                      {signed(status.status)}
                      {status.status < 0 && (
                        <span className="block text-xs font-normal">
                          Move money in
                        </span>
                      )}
                    </dd>
                  </div>
                )}
                {room && status.afterAll !== null ? (
                  <div className="lg:text-left">
                    <dt className="text-xs text-hero-muted">Overall</dt>
                    <dd
                      className={cn(
                        "font-medium",
                        status.afterAll < 0 && "text-hero-negative",
                      )}
                    >
                      {status.afterAll < 0 ? "−" : ""}
                      {formatINR(Math.abs(status.afterAll))}
                    </dd>
                  </div>
                ) : (
                  status.afterAll !== null &&
                  status.afterAll !== status.status && (
                    <div className="text-center lg:text-left">
                      <dt className="text-xs text-hero-muted">Cashflow</dt>
                      <dd
                        className={cn(
                          "font-medium",
                          status.status < 0 && "text-hero-negative",
                        )}
                      >
                        {signed(status.status)}
                      </dd>
                    </div>
                  )
                )}
                {status.afterAll !== null && (
                  <div className="text-right lg:text-left">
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

            {/* Quick actions, instead of add rows in each list. */}
            <nav
              aria-label="Quick actions"
              className="grid grid-cols-4 gap-2 max-lg:order-7 lg:hidden"
            >
              {quickActions(false)}
            </nav>

            {/* Debit (owner, 25 Dec 2026, was Due this month): everything to pay, soonest first. Card bills
                are listed for their dates but already counted in On your
                cards. */}
            <section
              aria-labelledby="debit-title"
              className="space-y-2 max-lg:order-9"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <h2
                  id="debit-title"
                  className="text-lg font-bold tracking-tight"
                >
                  Debit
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
                      if (p.kind === "split")
                        return (
                          <li key={p.key}>
                            <Link
                              href="/split"
                              className="press flex items-center gap-3 py-3"
                              aria-label={`Open the Splitter with ${p.name}`}
                            >
                              <RowIcon icon={HandCoins} />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-baseline justify-between gap-3">
                                  <span className="min-w-0 break-words text-sm font-medium">
                                    {p.name}
                                  </span>
                                  <span className="tabular shrink-0 text-sm font-semibold">
                                    {formatINR(p.amount)}
                                  </span>
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  You owe them · Splitter
                                </span>
                              </span>
                            </Link>
                          </li>
                        );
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
          </div>
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            {/* Loans live under What you owe on Goals; ones switched to Show
                on Status (owner, 28 Dec 2026) show their progress here too. */}
            {payingBack.length > 0 && (
              <section
                aria-labelledby="paying-back-title"
                className="space-y-2 max-lg:order-9"
              >
                <h2
                  id="paying-back-title"
                  className="px-1 text-lg font-bold tracking-tight"
                >
                  Paying back
                </h2>
                <ul className="surface-card divide-y rounded-3xl border border-border/60 bg-card px-4 py-2">
                  {payingBack.map((l) => (
                    <LoanRow
                      key={l.id}
                      view={loanView(l, today)}
                      today={today}
                      repayments={repayments}
                    />
                  ))}
                </ul>
              </section>
            )}

            {/* Credit (owner, 25 Dec 2026, was Coming back to you): money
                people owe you. Counted in the big card. No Got it button
                (owner): tap a row and Remove it once it lands. */}
            <section
              aria-labelledby="credit-title"
              className="space-y-2 max-lg:order-10"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <h2
                  id="credit-title"
                  className="text-lg font-bold tracking-tight"
                >
                  Credit
                </h2>
                <span className="flex-1" />
                <Link
                  href="/split"
                  className="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium"
                >
                  <Users className="size-4" aria-hidden />
                  Splitter
                </Link>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="min-h-11"
                  aria-label="Add a credit"
                  onClick={() =>
                    setSheet({
                      kind: "item",
                      itemKind: "owed_to_me",
                      item: null,
                    })
                  }
                >
                  <Plus className="size-4" aria-hidden />
                  Add
                </Button>
              </div>
              <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
                {status.owed.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    Paid for someone? Add what they owe you here.
                  </p>
                ) : (
                  <ul className="divide-y" aria-label="Owed to you">
                    {status.owed.map((i) =>
                      i.split ? (
                        <li key={i.id}>
                          <Link
                            href="/split"
                            className="press flex items-center gap-3 py-3"
                            aria-label={`Open the Splitter with ${i.label}`}
                          >
                            <RowIcon icon={HandCoins} />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-3">
                                <span className="min-w-0 break-words text-sm font-medium">
                                  {i.label}
                                </span>
                                <span className="tabular shrink-0 text-sm font-semibold">
                                  {formatINR(i.amount)}
                                </span>
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                Owes you · Splitter
                              </span>
                            </span>
                          </Link>
                        </li>
                      ) : (
                        <OwedRow
                          key={i.id}
                          item={i}
                          onEdit={() =>
                            setSheet(
                              i.self
                                ? { kind: "self" }
                                : {
                                    kind: "item",
                                    itemKind: "owed_to_me",
                                    item: i,
                                  },
                            )
                          }
                        />
                      ),
                    )}
                  </ul>
                )}
              </div>
            </section>
            {/* Cashback caps this month. */}
            <div className="empty:hidden max-lg:order-6">{cashback}</div>
            {/* The monthly backup reminder sits at the end, so it doesn't push
              the big card down (owner, 22 Dec 2026). */}
            {backupDue && (
              <Link
                href="/settings#backup"
                className="block rounded-2xl border border-border/60 bg-card p-3 text-sm max-lg:order-11"
              >
                Time for this month&apos;s backup.{" "}
                <span className="text-primary underline">Download it</span>
              </Link>
            )}
          </div>
          {/* Your cards: swipe through the faces, tap one to open it. */}
          <section
            aria-labelledby="cards-title"
            className="space-y-2 max-lg:order-8 lg:col-span-2"
          >
            <div className="flex flex-wrap items-center gap-x-1 px-1">
              <h2
                id="cards-title"
                className="mr-auto text-lg font-bold tracking-tight"
              >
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
                      className="w-[80%] max-w-80 shrink-0 snap-start lg:w-auto lg:max-w-none"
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
        </div>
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
      {sheet?.kind === "self" && selfLoan && (
        <SelfLoanSheet loan={selfLoan} today={today} onClose={close} />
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
            ? "Counts in Overall on Status right away. Remove it once it lands in your bank."
            : "Comes off Cashflow until you mark it paid. Your bank balance isn't changed."}
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {item && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "outline"}
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? // Money owed to you is marked done, as Got it did, so it
                  // stays in backups; something to pay is deleted.
                  run(() =>
                    owed
                      ? setMoneyItemDone({ id: item.id, done: true })
                      : deleteMoneyItem(item.id),
                  )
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

/** "₹30,281" in green, or "−₹61,009" in red. */
/** "+₹1,200" or "−₹1,200" (owner, 26 Dec 2026); nothing in front of ₹0. */
function signed(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
}

function StatusAmount({
  value,
  display,
  signed: withSign,
  className,
}: {
  value: number;
  /** Text to show in place of the amount; `value` still sets the colour. */
  display?: string;
  /** Cashflow shows + or −; Overall only its colour (owner, 26 Dec 2026). */
  signed: boolean;
  className?: string;
}) {
  return (
    <p
      data-testid="status-amount"
      data-short={value < 0 ? "true" : undefined}
      className={cn(
        "tabular mt-1 break-words font-semibold leading-tight tracking-tight",
        value < 0 ? "text-hero-negative" : "text-hero-positive",
        className,
      )}
    >
      {/* No "left" or "short" word (owner, 25 Dec 2026): a minus and red
          say it's short, a plus and green that there's money over. */}
      <span className="whitespace-nowrap">
        {display ?? (withSign ? signed(value) : formatINR(Math.abs(value)))}
      </span>
    </p>
  );
}

/** Money someone owes you: tap to change it, or Remove it in the sheet once it lands. */
function OwedRow({ item, onEdit }: { item: MoneyItem; onEdit: () => void }) {
  return (
    <li>
      <button
        type="button"
        className="press flex w-full items-center gap-3 py-3 text-left"
        aria-label={item.self ? "Open the self loan" : `Update ${item.label}`}
        onClick={onEdit}
      >
        <RowIcon icon={HandCoins} />
        <span className="min-w-0 flex-1">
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
          {item.self ? (
            <span className="block text-xs text-muted-foreground">
              Your Budget pays it back
              {item.due ? ` by ${shortDate(item.due)}` : ""}
            </span>
          ) : (
            item.due && (
              <span className="block text-xs text-muted-foreground">
                Expected {shortDate(item.due)}
              </span>
            )
          )}
        </span>
      </button>
    </li>
  );
}

/**
 * The card faces: one row you swipe through on a phone. From 1024px they're
 * two across, and from 1280px up to four, all in view.
 */
function CardRail({
  count,
  children,
}: {
  count: number;
  children: React.ReactNode;
}) {
  return (
    <ul
      aria-label="Card faces"
      className={cn(
        "-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0",
        count === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3",
      )}
    >
      {children}
    </ul>
  );
}
