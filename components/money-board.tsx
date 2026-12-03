"use client";

import {
  ArrowUpRight,
  Banknote,
  ChevronRight,
  CreditCard,
  HandCoins,
  Landmark,
  Plus,
  Receipt,
  Target,
  type LucideIcon,
} from "lucide-react";
import { CardFace } from "@/components/card-face";
import Link from "next/link";
import { useCallback, useState } from "react";
import { BillSheet, useRun } from "@/components/bill-sheet";
import {
  CreditPaymentButton,
  CreditPaymentProvider,
} from "@/components/credit-payment";
import { MoneyInput } from "@/components/money-input";
import { useQuickAction } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import { SimpleCardSheet } from "@/components/simple-card-sheet";
import { Button } from "@/components/ui/button";
import { useDayRefresh } from "@/components/use-day-refresh";
import { saveBankBalance } from "@/lib/bank-actions";
import type { Bill, Card } from "@/lib/cards";
import { clearParam } from "@/lib/clear-param";
import { formatDate, formatINR } from "@/lib/format";
import type { MoneyItem, MoneyStatus, Payable } from "@/lib/money-status";
import { deleteMoneyItem, saveMoneyItem } from "@/lib/money-item-actions";
import { Field } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** "−₹2,10,733" for a negative amount. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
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

export interface MilestoneSummary {
  reached: number;
  total: number;
  /** The open milestone with the soonest end, as "HSBC: Fee waiver 64%". */
  next: string | null;
  /** That milestone's progress, 0 to 1. */
  progress: number | null;
}

/**
 * The first page, like the owner's sheet: Status (bank minus what's to pay),
 * Debit (unpaid card bills and this month's EMIs), Credit (the bank), the
 * cards with their bill and due days, and a way into milestones. Card bills
 * aren't debt and the bank isn't an asset: neither touches net worth.
 */
export function MoneyBoard({
  cards,
  status,
  bankOn,
  hasBank,
  milestones,
  today,
  action,
}: {
  cards: Card[];
  status: MoneyStatus;
  bankOn: string | null;
  hasBank: boolean;
  milestones: MilestoneSummary;
  today: string;
  action: string | null;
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
  const short = status.status < 0;
  const b = status.bills;
  const billsLine =
    b.count === 0
      ? "No card bills to pay right now"
      : b.late && b.nextDue
        ? b.nextDue < today
          ? `Overdue, was due ${shortDate(b.nextDue)}`
          : "Due today"
        : `${b.count} bill${b.count === 1 ? "" : "s"} to pay${b.nextDue ? ` · next due ${shortDate(b.nextDue)}` : ""}`;

  return (
    <CreditPaymentProvider>
      <div className="space-y-5">
        <h1 className="text-2xl font-semibold tracking-tight">Status</h1>

        {/* Big: this month's card bills. Small: the overall picture. */}
        <section aria-label="Status" className="hero-card rounded-[28px] p-5">
          <p className="text-sm text-hero-muted">Card bills</p>
          <p className="tabular mt-1 break-words text-[2.5rem] font-semibold leading-none tracking-tight">
            {b.total > 0 ? formatINR(b.total) : "All paid"}
          </p>
          <p
            className={cn(
              "mt-2 text-sm",
              b.late ? "font-medium text-hero-danger" : "text-hero-muted",
            )}
          >
            {billsLine}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-white/10 pt-3">
            <div className="min-w-0">
              <dt className="text-xs text-hero-muted">You have</dt>
              <dd className="tabular text-base font-semibold">
                {formatINR(status.credit)}
              </dd>
            </div>
            <div className="min-w-0 text-right">
              <dt className="text-xs text-hero-muted">To pay</dt>
              <dd className="tabular text-base font-semibold">
                {formatINR(status.toPay)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-hero-muted">
                {short ? "Short after paying" : "Left after paying"}
              </dt>
              <dd
                className={cn(
                  "tabular text-base font-semibold",
                  short ? "text-hero-danger" : "text-hero-accent",
                )}
              >
                {signed(status.status)}
              </dd>
            </div>
            {status.afterAll !== null && (
              <div className="min-w-0 text-right">
                <dt className="text-xs text-hero-muted">After all card dues</dt>
                <dd
                  className={cn(
                    "tabular text-base font-semibold",
                    status.afterAll < 0
                      ? "text-hero-danger"
                      : "text-hero-accent",
                  )}
                >
                  {signed(status.afterAll)}
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Quick actions, instead of add rows in each list. */}
        <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2">
          <QuickButton
            icon={Receipt}
            text="Add bill"
            label="Add a card bill"
            onClick={pickBill}
          />
          <QuickButton
            icon={Landmark}
            text="Bank"
            label="Update bank balance"
            onClick={() => setSheet({ kind: "bank" })}
          />
          <QuickButton
            icon={HandCoins}
            text="Owed to me"
            label="Add money you're owed"
            onClick={() =>
              setSheet({ kind: "item", itemKind: "owed_to_me", item: null })
            }
          />
          <QuickButton
            icon={ArrowUpRight}
            text="To pay"
            label="Add something to pay"
            onClick={() =>
              setSheet({ kind: "item", itemKind: "to_pay", item: null })
            }
          />
        </nav>

        {/* Your cards: swipe through the faces, tap one to open it. */}
        <section aria-labelledby="cards-title" className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 id="cards-title" className="text-lg font-semibold">
              Your cards
            </h2>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="min-h-11"
              onClick={() => setSheet({ kind: "card", card: null })}
            >
              <Plus className="size-4" aria-hidden />
              Add a card
            </Button>
          </div>
          {cards.length === 0 ? (
            <div className="surface-card space-y-2 rounded-3xl border border-dashed border-border bg-card p-6 text-center">
              <CreditCard className="mx-auto size-8 text-primary" aria-hidden />
              <p className="text-sm text-muted-foreground">
                Add your cards with their bill and due days.
              </p>
            </div>
          ) : (
            <ul
              aria-label="Card faces"
              className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]"
            >
              {cards.map((c, i) => {
                const mine = status.byCard[c.id] ?? {
                  unpaid: 0,
                  nextDue: null,
                };
                return (
                  <li
                    key={c.id}
                    className="w-[80%] max-w-80 shrink-0 snap-start"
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
            </ul>
          )}
        </section>

        {/* Debit: everything to pay, soonest first. */}
        <section aria-labelledby="debit-title" className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h2 id="debit-title" className="text-lg font-semibold">
              Debit
            </h2>
            <span className="text-xs text-muted-foreground">
              What you have to pay
            </span>
          </div>
          <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
            {status.payables.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                Nothing to pay right now. Add a bill when a statement comes in.
              </p>
            ) : (
              <ul className="divide-y" aria-label="To pay">
                {status.payables.map((p) => {
                  const d = dueText(p.due, today);
                  return (
                    <li key={p.key} className="flex items-center gap-3 py-3">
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
                        <span className="block break-words text-sm font-medium">
                          {p.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {p.detail} ·{" "}
                          <span
                            className={cn(d.late && "font-medium text-danger")}
                          >
                            {d.text}
                          </span>
                        </span>
                      </button>
                      <span className="tabular shrink-0 text-sm font-semibold">
                        {formatINR(p.amount)}
                      </span>
                      <CreditPaymentButton
                        text="Paid"
                        payment={
                          p.kind === "bill"
                            ? {
                                kind: "bill",
                                id: p.id,
                                label: `${p.name} bill`,
                              }
                            : p.kind === "item"
                              ? { kind: "item", id: p.id, label: p.name }
                              : {
                                  kind: "emi",
                                  id: p.id,
                                  date: p.due!,
                                  label: `${p.name} EMI`,
                                }
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="tabular flex items-baseline justify-between border-t py-3 text-sm font-semibold">
              <span>Total</span>
              <span>{formatINR(status.toPay)}</span>
            </p>
          </div>
        </section>

        {/* Credit: money in hand and money owed to you. */}
        <section aria-labelledby="credit-title" className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h2 id="credit-title" className="text-lg font-semibold">
              Credit
            </h2>
            <span className="text-xs text-muted-foreground">What you have</span>
          </div>
          <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
            <div className="flex items-center gap-3 py-3">
              <RowIcon icon={Landmark} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Bank</p>
                <p className="text-xs text-muted-foreground">
                  {hasBank && bankOn
                    ? `Updated ${formatDate(bankOn)}`
                    : "Not added yet"}
                </p>
              </div>
              <span className="tabular shrink-0 text-sm font-semibold">
                {formatINR(status.bank)}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11 shrink-0"
                onClick={() => setSheet({ kind: "bank" })}
              >
                Update
              </Button>
            </div>
            {status.owed.length > 0 && (
              <ul className="divide-y border-t" aria-label="Owed to you">
                {status.owed.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-3">
                    <RowIcon icon={HandCoins} />
                    <button
                      type="button"
                      className="press min-w-0 flex-1 text-left"
                      aria-label={`Edit ${i.label}`}
                      onClick={() =>
                        setSheet({
                          kind: "item",
                          itemKind: "owed_to_me",
                          item: i,
                        })
                      }
                    >
                      <span className="block break-words text-sm font-medium">
                        {i.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Owed to you
                        {i.due ? ` · Expected ${shortDate(i.due)}` : ""}
                      </span>
                    </button>
                    <span className="tabular shrink-0 text-sm font-semibold">
                      {formatINR(i.amount)}
                    </span>
                    <CreditPaymentButton
                      text="Got it"
                      payment={{
                        kind: "item",
                        id: i.id,
                        label: i.label,
                        received: true,
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
            <p className="tabular flex items-baseline justify-between border-t py-3 text-sm font-semibold">
              <span>Total</span>
              <span>{formatINR(status.credit)}</span>
            </p>
          </div>
        </section>

        {cards.length > 0 && (
          <Link
            href="/cards/milestones"
            className="press surface-card flex items-center gap-3 rounded-3xl border border-border/60 bg-card p-4"
          >
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Target className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Card milestones</span>
              <span className="block truncate text-xs text-muted-foreground">
                {milestones.total === 0
                  ? "Track fee waivers and spend rewards"
                  : `${milestones.reached} of ${milestones.total} reached${milestones.next ? ` · ${milestones.next}` : ""}`}
              </span>
              {milestones.progress !== null && (
                <span
                  className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted"
                  aria-hidden
                >
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.round(milestones.progress * 100)}%`,
                    }}
                  />
                </span>
              )}
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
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
        <BankSheet balance={hasBank ? status.bank : null} onClose={close} />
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
  onClose,
}: {
  balance: number | null;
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
          Not counted in net worth, because it goes in and out every month.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}

function QuickButton({
  icon: Icon,
  text,
  label,
  onClick,
}: {
  icon: LucideIcon;
  text: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="press flex flex-col items-center gap-1.5 rounded-2xl py-1 text-xs font-medium"
    >
      <span className="surface-card inline-flex size-14 items-center justify-center rounded-full border border-border/60 bg-card text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      {text}
    </button>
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
          ? `Edit ${item.label}`
          : owed
            ? "Money you're owed"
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
        <Field label={owed ? "Who or what" : "What for"} htmlFor="i-label">
          <Input
            id="i-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={60}
            placeholder={owed ? "e.g. Friend, refund" : "e.g. Rent share"}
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
            ? "Counts under Credit until you tap Got it. Your bank balance isn't changed."
            : "Counts under Debit until you mark it paid. Your bank balance isn't changed."}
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
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}
