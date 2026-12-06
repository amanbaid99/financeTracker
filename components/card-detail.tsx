"use client";

import { Armchair, Mail, Plus, Receipt, Wallet, X } from "lucide-react";
import { Split } from "@/components/split";
import { SyncNowButton } from "@/components/sync-now-button";
import { useState } from "react";
import { BillSheet, monthLabel, useRun } from "@/components/bill-sheet";
import { CardEmis } from "@/components/card-emis";
import { CardFace, cardDays } from "@/components/card-face";
import { CardSwipe } from "@/components/card-swipe";
import { CardMilestones } from "@/components/card-milestones";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { SimpleCardSheet } from "@/components/simple-card-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDayRefresh } from "@/components/use-day-refresh";
import type { CardEmiView } from "@/lib/card-emis";
import { loungesLeft } from "@/lib/card-lounges";
import { unbilledSpend, type Bill, type Card } from "@/lib/cards";
import {
  deleteCardTransaction,
  deleteLoungeVisit,
  logQuarterVisit,
  saveOutstanding,
} from "@/lib/cards-actions";
import { todayIST } from "@/lib/dates";
import { merchantLabel } from "@/lib/card-alerts";
import { formatDate, formatINR, timeIST, updatedWhen } from "@/lib/format";

/** "Today, 11:43 am", "Yesterday, 7:05 pm" or "4 Dec, 1:20 pm". */
function spendWhen(at: string, today: string): string {
  const day = todayIST(new Date(at));
  const yesterday = todayIST(
    new Date(Date.parse(today + "T12:00:00+05:30") - 86_400_000),
  );
  const label =
    day === today
      ? "Today"
      : day === yesterday
        ? "Yesterday"
        : formatDate(day).replace(/ \d{4}$/, "");
  return `${label}, ${timeIST(at)}`;
}
import { cn, EDITABLE } from "@/lib/utils";

type SheetState =
  | { kind: "card" }
  | { kind: "bill"; bill: Bill | null }
  | { kind: "outstanding" }
  | { kind: "lounge" }
  | null;

/** A card's own page: face, outstanding, lounge visits, EMIs, bills, milestones. */
export function CardDetail({
  card,
  index,
  unpaid,
  due,
  today,
  prevId = null,
  nextId = null,
  canSyncNow = false,
  emis = [],
}: {
  card: Card;
  index: number;
  unpaid: number;
  due: string | null;
  today: string;
  /** Neighbouring cards for swiping; null with one card. */
  prevId?: string | null;
  nextId?: string | null;
  /** The Gmail script's web app link is saved: show Sync now. */
  canSyncNow?: boolean;
  /** EMIs still running on this card. */
  emis?: CardEmiView[];
}) {
  useDayRefresh(today);
  const ahead = emis.reduce((s, v) => s + v.ahead, 0);
  const [sheet, setSheet] = useState<SheetState>(null);
  const close = () => setSheet(null);
  const lounge = loungesLeft(card, today);
  const bills = [...card.bills].sort((a, b) => b.month.localeCompare(a.month));
  const unbilled = unbilledSpend(card);
  const spends = card.emailSpends ?? [];
  const emailTotal = spends.reduce(
    (t, s) => t + (s.kind === "credit" ? -s.amount : s.amount),
    0,
  );
  const { run, pending } = useRun();

  return (
    <div className="space-y-5">
      <h1 className="sr-only">{card.label}</h1>
      <Split
        side={
          <>
            <CardSwipe prevId={prevId} nextId={nextId}>
              <CardFace
                card={card}
                index={index}
                unpaid={unpaid}
                due={due}
                today={today}
                link={false}
              />
            </CardSwipe>

            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() => setSheet({ kind: "card" })}
              >
                Edit card
              </Button>
              <Button
                variant="outline"
                className="min-h-11"
                aria-label={`Add a ${card.label} bill`}
                onClick={() => setSheet({ kind: "bill", bill: null })}
              >
                <Plus className="size-4" aria-hidden />
                Bill
              </Button>
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() => setSheet({ kind: "outstanding" })}
              >
                Outstanding
              </Button>
            </div>

            {canSyncNow && (
              <div className="-my-2 flex flex-wrap items-center justify-end">
                <SyncNowButton />
              </div>
            )}

            <section
              aria-label="Card summary"
              className="surface-card divide-y rounded-3xl border border-border/60 bg-card px-4"
            >
              <Line
                icon={Receipt}
                title="Bill and due days"
                value={cardDays(card)}
              />
              <Line
                icon={Wallet}
                title="Total outstanding"
                value={
                  card.outstanding != null
                    ? `${formatINR(card.outstanding)} · Updated ${updatedWhen(card.outstandingOn!, card.outstandingAt, today)}${ahead > 0 ? `. Includes ${formatINR(ahead)} of EMIs not billed yet.` : ""}`
                    : "Not added. Copy it from your card app when you want."
                }
                onClick={() => setSheet({ kind: "outstanding" })}
              />
              {spends.length > 0 && card.typedOutstanding && (
                <Line
                  icon={Mail}
                  title="From alert emails"
                  value={`${formatINR(card.typedOutstanding.amount)} you typed on ${formatDate(card.typedOutstanding.on)}, plus ${formatINR(emailTotal)} from ${spends.length} ${spends.length === 1 ? "email" : "emails"}`}
                />
              )}
              {card.annualFee ? (
                <Line
                  icon={Receipt}
                  title="Annual fee"
                  value={formatINR(card.annualFee)}
                />
              ) : null}
            </section>
          </>
        }
      >
        {spends.length > 0 && (
          <section aria-labelledby="spends-title" className="space-y-2">
            <h2 id="spends-title" className="px-1 text-lg font-semibold">
              Spends since your update
            </h2>
            <ul
              className="surface-card divide-y rounded-3xl border border-border/60 bg-card px-4"
              aria-label="Spends from alert emails"
            >
              {spends.map((s) => (
                <li
                  key={s.id}
                  className="flex min-h-11 items-center gap-3 py-3 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {merchantLabel(s.merchant)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {spendWhen(s.at, today)}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-right font-semibold">
                    {s.kind === "credit" ? "−" : ""}
                    {formatINR(s.amount)}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="-mr-2 size-11 shrink-0 text-muted-foreground"
                    disabled={pending}
                    aria-label={`Remove ${formatINR(s.amount)} spend`}
                    onClick={() => run(() => deleteCardTransaction(s.id))}
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* No lounge access on this card: no section at all. */}
        {lounge.allowance !== 0 && (
          <section aria-labelledby="lounge-title" className="space-y-2">
            <h2 id="lounge-title" className="px-1 text-lg font-semibold">
              Lounge visits
            </h2>
            <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
              {lounge.allowance === null ? (
                <button
                  type="button"
                  onClick={() => setSheet({ kind: "card" })}
                  className="press flex min-h-11 w-full items-center gap-3 py-3 text-left text-sm text-muted-foreground"
                >
                  <Armchair className="size-5 shrink-0" aria-hidden />
                  Add how many free visits you get a quarter, in Edit card.
                </button>
              ) : (
                <>
                  <div className="flex items-center gap-3 py-3">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <Armchair className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {lounge.left} of {lounge.allowance} left
                      </p>
                      <p className="text-xs text-muted-foreground">
                        This quarter, {lounge.quarter.label}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setSheet({ kind: "lounge" })}
                    >
                      Log a visit
                    </Button>
                  </div>
                  {lounge.visits.length > 0 && (
                    <ul
                      className="divide-y border-t"
                      aria-label="Visits this quarter"
                    >
                      {lounge.visits.map((v) => (
                        <li
                          key={v.id}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span>
                            {formatDate(v.date)}
                            {v.visits > 1 ? ` · ${v.visits} visits` : ""}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="min-h-11"
                            disabled={pending}
                            aria-label={`Remove visit on ${formatDate(v.date)}`}
                            onClick={() => run(() => deleteLoungeVisit(v.id))}
                          >
                            Remove
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        <CardEmis card={card} emis={emis} today={today} />

        <section aria-labelledby="bills-title" className="space-y-2">
          <h2 id="bills-title" className="px-1 text-lg font-semibold">
            Bills
          </h2>
          <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
            {card.outstanding != null && (
              <button
                type="button"
                onClick={() => setSheet({ kind: "outstanding" })}
                aria-label="Unbilled, update outstanding"
                className="press flex min-h-11 w-full items-center justify-between gap-3 border-b py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium">Unbilled</span>
                  <span className="block text-xs text-muted-foreground">
                    {unbilled
                      ? `Since your last bill · ${formatDate(unbilled.asOf)}`
                      : "Update your outstanding to count it"}
                  </span>
                </span>
                {unbilled && (
                  <span className="tabular shrink-0 text-sm font-semibold">
                    {formatINR(unbilled.amount)}
                  </span>
                )}
              </button>
            )}
            {bills.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No bills yet.
              </p>
            ) : (
              <ul className="divide-y" aria-label="Bill history">
                {bills.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => setSheet({ kind: "bill", bill: b })}
                      aria-label={`Edit ${monthLabel(b.month)} bill`}
                      className="press flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">
                          {monthLabel(b.month)}
                        </span>
                        <span
                          className={cn(
                            "block text-xs",
                            b.paid
                              ? "text-muted-foreground"
                              : "font-medium text-warning",
                          )}
                        >
                          {b.paid ? "Paid" : "Unpaid"}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "tabular shrink-0 text-sm font-semibold",
                          EDITABLE,
                        )}
                      >
                        {formatINR(b.amount)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <CardMilestones cards={[card]} today={today} single />
      </Split>

      {sheet?.kind === "card" && (
        <SimpleCardSheet
          card={card}
          index={index}
          onClose={close}
          onSaved={() => {}}
        />
      )}
      {sheet?.kind === "bill" && (
        <BillSheet
          card={card}
          bill={sheet.bill}
          today={today}
          onClose={close}
        />
      )}
      {sheet?.kind === "outstanding" && (
        <OutstandingSheet card={card} onClose={close} />
      )}
      {sheet?.kind === "lounge" && (
        <LoungeSheet card={card} today={today} onClose={close} />
      )}
    </div>
  );
}

function Line({
  icon: Icon,
  title,
  value,
  onClick,
}: {
  icon: typeof Receipt;
  title: string;
  value: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">{title}</span>
        <span className="block break-words text-sm font-medium">{value}</span>
      </span>
    </>
  );
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Edit ${title.toLowerCase()}`}
      className="press flex min-h-11 w-full items-center gap-3 py-3 text-left"
    >
      {inner}
    </button>
  ) : (
    <div className="flex min-h-11 items-center gap-3 py-3">{inner}</div>
  );
}

function OutstandingSheet({
  card,
  onClose,
}: {
  card: Card;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(card.outstanding ?? null);
  const fromEmail = (card.emailSpends ?? []).length > 0;
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Total outstanding" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveOutstanding({ cardId: card.id, amount: amount ?? 0 }));
        }}
      >
        <Field
          label="Outstanding today, billed and unbilled"
          htmlFor="o-amount"
        >
          <MoneyInput
            id="o-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          Copy it from your card app. Status uses it for Overall, and milestones
          count the unbilled part. Not debt, so net worth doesn&apos;t change.
          Spends from alert emails after you save are added on top.
          {fromEmail &&
            " Saving starts the count fresh, so spends already listed drop off."}
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {card.outstanding != null && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              run(() => saveOutstanding({ cardId: card.id, amount: null }))
            }
          >
            Clear outstanding
          </Button>
        )}
      </form>
    </Sheet>
  );
}

function LoungeSheet({
  card,
  today,
  onClose,
}: {
  card: Card;
  today: string;
  onClose: () => void;
}) {
  const [date, setDate] = useState(today);
  const [visits, setVisits] = useState("1");
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Log a lounge visit" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            logQuarterVisit({
              cardId: card.id,
              date,
              visits: Number(visits) || 1,
            }),
          );
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="v-date">
            <Input
              id="v-date"
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Visits" htmlFor="v-count">
            <Input
              id="v-count"
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              value={visits}
              onChange={(e) => setVisits(e.target.value)}
              required
            />
          </Field>
        </div>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save visit"}
        </Button>
      </form>
    </Sheet>
  );
}
