"use client";

import { ChevronRight, CreditCard, Plus, Target } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { BillSheet, useRun } from "@/components/bill-sheet";
import { CreditPaymentButton, CreditPaymentProvider } from "@/components/credit-payment";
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
import type { MoneyStatus, Payable } from "@/lib/money-status";
import { cn } from "@/lib/utils";

/** "−₹2,10,733" for a negative amount. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
const shortDate = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");
const nth = (d: number) =>
  `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;

function dueText(due: string | null, today: string): { text: string; late: boolean } {
  if (!due) return { text: "No due date", late: false };
  if (due < today) return { text: `Overdue, was due ${shortDate(due)}`, late: true };
  if (due === today) return { text: "Due today", late: true };
  return { text: `Due ${shortDate(due)}`, late: false };
}

type SheetState =
  | { kind: "card"; card: Card | null }
  | { kind: "bill"; card: Card; bill: Bill | null }
  | { kind: "pick" }
  | { kind: "bank" }
  | null;

export interface MilestoneSummary {
  reached: number;
  total: number;
  /** The open milestone with the soonest end, as "HSBC: Fee waiver 64%". */
  next: string | null;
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
      return cards.length === 1 ? { kind: "bill", card: cards[0], bill: null } : { kind: "pick" };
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
  useQuickAction("card", useCallback(() => setSheet({ kind: "card", card: null }), []));
  useQuickAction("bank", useCallback(() => setSheet({ kind: "bank" }), []));

  const editBill = (p: Payable) => {
    const card = cards.find((c) => c.id === p.cardId);
    const bill = card?.bills.find((b) => b.id === p.id);
    if (card && bill) setSheet({ kind: "bill", card, bill });
  };
  const short = status.status < 0;

  return (
    <CreditPaymentProvider>
      <div className="space-y-5">
        <h1 className="text-2xl font-semibold tracking-tight">Cards</h1>

        {/* Status: what's left in the bank once everything due is paid. */}
        <section aria-label="Status" className="hero-card rounded-[28px] p-5">
          <p className="text-sm text-hero-muted">Status</p>
          <p
            className={cn(
              "tabular mt-1 break-words text-[2.5rem] font-semibold leading-none tracking-tight",
              short ? "text-hero-danger" : "text-hero-accent",
            )}
          >
            {signed(status.status)}
          </p>
          <p className="mt-2 text-sm text-hero-muted">
            {short ? "Short after paying everything below" : "Left after paying everything below"}
          </p>
          <dl className="mt-5 flex items-start justify-between gap-3 border-t border-white/10 pt-3">
            <div className="min-w-0">
              <dt className="text-xs text-hero-muted">In the bank</dt>
              <dd className="tabular text-lg font-semibold">{formatINR(status.bank)}</dd>
            </div>
            <div className="min-w-0 text-right">
              <dt className="text-xs text-hero-muted">To pay</dt>
              <dd className="tabular text-lg font-semibold">{formatINR(status.toPay)}</dd>
            </div>
          </dl>
        </section>

        {/* Debit: everything to pay, soonest first. */}
        <section aria-labelledby="debit-title" className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h2 id="debit-title" className="text-lg font-semibold">Debit</h2>
            <span className="text-xs text-muted-foreground">What you have to pay</span>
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
                      <button
                        type="button"
                        className="press min-w-0 flex-1 text-left disabled:cursor-default"
                        disabled={p.kind !== "bill"}
                        onClick={() => editBill(p)}
                        aria-label={p.kind === "bill" ? `Edit ${p.name} bill` : undefined}
                      >
                        <span className="block break-words text-sm font-medium">{p.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {p.detail} ·{" "}
                          <span className={cn(d.late && "font-medium text-danger")}>{d.text}</span>
                        </span>
                      </button>
                      <span className="tabular shrink-0 text-sm font-semibold">
                        {formatINR(p.amount)}
                      </span>
                      <CreditPaymentButton
                        text="Paid"
                        payment={
                          p.kind === "bill"
                            ? { kind: "bill", id: p.id, label: `${p.name} bill` }
                            : { kind: "emi", id: p.id, date: p.due!, label: `${p.name} EMI` }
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

        {/* Credit: money in hand. */}
        <section aria-labelledby="credit-title" className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h2 id="credit-title" className="text-lg font-semibold">Credit</h2>
            <span className="text-xs text-muted-foreground">What you have</span>
          </div>
          <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
            <div className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Bank</p>
                <p className="text-xs text-muted-foreground">
                  {hasBank && bankOn ? `Updated ${formatDate(bankOn)}` : "Not added yet"}
                </p>
              </div>
              <span className="tabular shrink-0 text-sm font-semibold">{formatINR(status.bank)}</span>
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
          </div>
        </section>

        {/* Each card with its bill and due days. */}
        <section aria-labelledby="cards-title" className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 id="cards-title" className="text-lg font-semibold">Your cards</h2>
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
            <div className="surface-card space-y-2 rounded-3xl border border-border/60 bg-card p-6 text-center">
              <CreditCard className="mx-auto size-8 text-primary" aria-hidden />
              <p className="text-sm text-muted-foreground">
                Add your cards with their bill and due days.
              </p>
            </div>
          ) : (
            <ul className="surface-card divide-y rounded-3xl border border-border/60 bg-card px-4">
              {cards.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <button
                    type="button"
                    className="press min-w-0 flex-1 text-left"
                    aria-label={`Edit ${c.label}`}
                    onClick={() => setSheet({ kind: "card", card: c })}
                  >
                    <span className="block break-words text-sm font-medium">{c.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.statementDay || c.dueDay
                        ? [
                            c.statementDay && `Bill on ${nth(c.statementDay)}`,
                            c.dueDay && `Due on ${nth(c.dueDay)}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "Tap to add bill and due days"}
                    </span>
                  </button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11 shrink-0"
                    aria-label={`Add a ${c.label} bill`}
                    onClick={() => setSheet({ kind: "bill", card: c, bill: null })}
                  >
                    <Plus className="size-4" aria-hidden />
                    Bill
                  </Button>
                </li>
              ))}
            </ul>
          )}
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
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        )}
      </div>

      {sheet?.kind === "card" && (
        <SimpleCardSheet card={sheet.card} onClose={close} onSaved={() => {}} />
      )}
      {sheet?.kind === "bill" && (
        <BillSheet card={sheet.card} bill={sheet.bill} today={today} onClose={close} />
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
                  onClick={() => setSheet({ kind: "bill", card: c, bill: null })}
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

function BankSheet({ balance, onClose }: { balance: number | null; onClose: () => void }) {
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
          <span className="text-sm font-medium">What&apos;s in the bank today</span>
          <MoneyInput aria-label="Amount in the bank" value={amount} onChange={setAmount} required />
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
