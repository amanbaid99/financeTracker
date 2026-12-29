"use client";

import { CreditCard } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { BillSheet, useRun } from "@/components/bill-sheet";
import { CreditPaymentProvider, PaidButton } from "@/components/credit-payment";
import { MoneyInput } from "@/components/money-input";
import { useQuickAction } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import { SimpleCardSheet } from "@/components/simple-card-sheet";
import { Button } from "@/components/ui/button";
import { useDayRefresh } from "@/components/use-day-refresh";
import { saveBankBalance } from "@/lib/bank-actions";
import type { BankMove } from "@/lib/bank-alerts";
import type { Bill, Card } from "@/lib/cards";
import { clearParam } from "@/lib/clear-param";
import { todayIST } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";
import type { Cashflow } from "@/lib/cashflow";
import type { MoneyItem, MoneyStatus } from "@/lib/money-status";
import {
  deleteMoneyItem,
  saveMoneyItem,
  setMoneyItemDone,
} from "@/lib/money-item-actions";
import { Field } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const shortDate = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");
type SheetState =
  | { kind: "card"; card: Card | null }
  | { kind: "bill"; card: Card; bill: Bill | null }
  | { kind: "pick" }
  | { kind: "bills" }
  | { kind: "bank" }
  | { kind: "item"; itemKind: MoneyItem["kind"]; item: MoneyItem | null }
  | null;

/**
 * Home: one card (owner, 29 Dec 2026). Cashflow till salary, what's in the
 * bank and the card bills, plus the sheets its buttons and ?do= links open.
 */
export function MoneyBoard({
  cards,
  status,
  hasBank,
  bankEmail = { since: [], out: 0, in: 0, active: false, emailed: false },
  today,
  action,
  syncWarning = null,
  fundUpdate = null,
  cashflow = null,
}: {
  cards: Card[];
  status: MoneyStatus;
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
  /** A CAS from email waiting for review (a small line with Review). */
  fundUpdate?: React.ReactNode;
  /** Cashflow till salary: the first card (owner, 29 Dec 2026). */
  cashflow?: Cashflow | null;
}) {
  useDayRefresh(today);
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

  const c = cashflow;
  const short = c !== null && c.left < 0;
  const days =
    c === null
      ? 0
      : Math.max(
          0,
          Math.round(
            (Date.parse(`${c.salaryOn}T00:00:00Z`) -
              Date.parse(`${today}T00:00:00Z`)) /
              86400000,
          ),
        );
  const bills = status.bills;
  const billNote =
    bills.count === 0
      ? "Nothing due"
      : bills.late
        ? "Overdue"
        : bills.nextDue
          ? `Due ${shortDate(bills.nextDue)}`
          : `${bills.count} unpaid`;

  return (
    // With bank emails coming in, a bill payment already shows up as money
    // out, so don't offer to take it off the bank again.
    <CreditPaymentProvider hasBank={hasBank && !bankEmail.active}>
      {/* Home is one card (owner, 29 Dec 2026): cashflow till salary, the
          bank and card bills. Everything else lives on its own tab. */}
      <div className="mx-auto max-w-xl space-y-4 pt-12 lg:pt-0">
        <h1 className="sr-only">Home</h1>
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
        <section
          aria-label="Cashflow"
          className="hero-card rounded-[28px] p-6 lg:p-8"
        >
          <p className="text-sm text-hero-muted">Cashflow till salary</p>
          {c === null ? (
            <button
              type="button"
              className="press mt-2 text-left text-xl font-semibold underline decoration-white/30 underline-offset-4"
              onClick={() => setSheet({ kind: "bank" })}
            >
              Add your bank balance
            </button>
          ) : (
            <>
              <p
                data-testid="cashflow-amount"
                data-short={short ? "true" : undefined}
                className={cn(
                  "tabular mt-1 text-[2.5rem] font-semibold leading-tight tracking-tight lg:text-5xl",
                  short ? "text-hero-negative" : "text-hero-positive",
                )}
              >
                {signed(c.left)}
              </p>
              <p className="mt-1.5 text-sm text-hero-muted">
                {short
                  ? `Short by ${formatINR(-c.left)} before salary on ${shortDate(c.salaryOn)}`
                  : `You're fine till salary on ${shortDate(c.salaryOn)}`}
                {days > 0 ? ` · ${days} ${days === 1 ? "day" : "days"}` : ""}
              </p>
            </>
          )}
          <dl className="tabular mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
            <div>
              <dt>
                <button
                  type="button"
                  className="press text-left text-xs text-hero-muted underline decoration-white/30 underline-offset-4"
                  onClick={() => setSheet({ kind: "bank" })}
                >
                  In your bank
                </button>
              </dt>
              <dd className="text-lg font-semibold">
                {hasBank ? formatINR(status.bank) : "Not added"}
              </dd>
            </div>
            <div className="text-right">
              <dt>
                <button
                  type="button"
                  className="press text-right text-xs text-hero-muted underline decoration-white/30 underline-offset-4"
                  onClick={() => setSheet({ kind: "bills" })}
                >
                  Card bills
                </button>
              </dt>
              <dd className="text-lg font-semibold">
                {formatINR(bills.total)}
              </dd>
              <dd
                className={cn(
                  "text-xs text-hero-muted",
                  bills.late && "font-medium text-hero-negative",
                )}
              >
                {billNote}
              </dd>
            </div>
          </dl>
          {c !== null && c.rows.length > 0 && (
            <details className="group mt-4 border-t border-white/10 pt-3 text-sm">
              <summary className="press cursor-pointer list-none text-hero-muted underline decoration-white/30 underline-offset-4">
                What goes out before salary ({formatINR(c.out)})
              </summary>
              <ul
                aria-label="Going out before salary"
                className="tabular mt-3 space-y-2"
              >
                {c.rows.map((r) => (
                  <li
                    key={r.key}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span className="min-w-0">
                      <span className="font-medium">{r.name}</span>
                      <span className="text-hero-muted">
                        {" "}
                        ·{" "}
                        {r.date === null
                          ? r.detail
                          : r.date < today
                            ? "overdue"
                            : shortDate(r.date)}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium">
                      {formatINR(r.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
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
      {sheet?.kind === "bills" && (
        <Sheet title="Card bills" onClose={close}>
          {status.payables.some((p) => p.kind === "bill") ? (
            <ul className="divide-y" aria-label="Unpaid card bills">
              {status.payables
                .filter((p) => p.kind === "bill")
                .map((p) => {
                  const card = cards.find((x) => x.id === p.cardId);
                  const bill = card?.bills.find((b) => b.id === p.id);
                  return (
                    <li key={p.key} className="flex items-center gap-3 py-3">
                      <button
                        type="button"
                        className="press min-w-0 flex-1 text-left"
                        aria-label={`Edit ${p.name} bill`}
                        onClick={() =>
                          card && bill && setSheet({ kind: "bill", card, bill })
                        }
                      >
                        <span className="block break-words text-sm font-medium">
                          {p.name}
                        </span>
                        <span className="tabular block text-sm font-semibold">
                          {formatINR(p.amount)}
                        </span>
                        {p.due && (
                          <span
                            className={cn(
                              "block text-xs text-muted-foreground",
                              p.due < today && "font-medium text-danger",
                            )}
                          >
                            {p.due < today
                              ? `Overdue, was due ${shortDate(p.due)}`
                              : `Due ${shortDate(p.due)}`}
                          </span>
                        )}
                      </button>
                      <PaidButton
                        payment={{
                          kind: "bill",
                          id: p.id,
                          label: `${p.name} bill`,
                          amount: p.amount,
                        }}
                      />
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="py-2 text-sm text-muted-foreground">
              No card bills to pay right now.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="mt-4 min-h-11 w-full"
            aria-label="Add a card bill"
            onClick={pickBill}
          >
            Add a bill
          </Button>
        </Sheet>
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

/** "+₹1,200" or "−₹1,200" (owner, 26 Dec 2026); nothing in front of ₹0. */
function signed(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
}
