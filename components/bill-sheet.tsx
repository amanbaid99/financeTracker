"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Bill, Card } from "@/lib/cards";
import { payBillFromBank } from "@/lib/bank-actions";
import { deleteBill, saveBill } from "@/lib/cards-actions";
import { formatINR } from "@/lib/format";
import { billDueDate } from "@/lib/money-status";

/** Saves through a server action, refreshes, then closes. */
export function useRun(onDone?: (id?: string) => void) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (
    fn: () => Promise<{ ok: boolean; error?: string; id?: string }>,
  ) =>
    start(async () => {
      setError("");
      try {
        const res = await fn();
        if (!res.ok) return setError(res.error ?? "Something went wrong");
        router.refresh();
        onDone?.(res.id);
      } catch {
        setError("Could not save. Check your connection and try again.");
      }
    });
  const errorText = error && (
    <p
      role="alert"
      className="rounded-lg bg-danger-soft p-2 text-sm text-danger"
    >
      {error}
    </p>
  );
  return { pending, run, errorText };
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const monthLabel = (iso: string) =>
  `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/** The month after the latest bill, or this month if that's in the future. */
function nextBillMonth(card: Card, today: string): string {
  const latest = [...card.bills].sort((x, y) =>
    y.month.localeCompare(x.month),
  )[0]?.month;
  if (!latest) return today.slice(0, 7);
  const [y, m] = latest.split("-").map(Number);
  const next =
    m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return next > today.slice(0, 7) ? today.slice(0, 7) : next;
}

/**
 * Log or edit a card bill. A new bill is unpaid, so it shows under Debit
 * until it's marked paid. Every bill counts toward the card's milestones.
 */
export function BillSheet({
  card,
  bill,
  today,
  bank = null,
  onClose,
}: {
  card: Card;
  bill: Bill | null;
  today: string;
  /** The saved bank balance, or null: offers to take a newly paid bill off it. */
  bank?: number | null;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(
    bill ? bill.month.slice(0, 7) : nextBillMonth(card, today),
  );
  const [amount, setAmount] = useState<number | null>(bill?.amount ?? null);
  const [due, setDue] = useState(
    bill
      ? (bill.dueDate ?? "")
      : (billDueDate(
          nextBillMonth(card, today),
          card.statementDay,
          card.dueDay,
        ) ?? ""),
  );
  const [paid, setPaid] = useState(bill?.paid ?? false);
  const [fromBank, setFromBank] = useState(false);
  // Only when this save turns an unpaid bill into a paid one.
  const offerBank =
    bank != null && !!bill && !bill.paid && paid && (amount ?? 0) > 0;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, run, errorText } = useRun(onClose);

  return (
    <Sheet
      title={bill ? `Edit ${card.label} bill` : `Add a ${card.label} bill`}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const saved = await saveBill({
              id: bill?.id ?? null,
              cardId: card.id,
              month,
              amount: amount ?? 0,
              dueDate: due || null,
              paid,
              note: bill?.note ?? null,
            });
            if (!saved.ok || !offerBank || !fromBank || !bill) return saved;
            const taken = await payBillFromBank({ billId: bill.id });
            return taken.ok
              ? saved
              : {
                  ok: false,
                  error: `Bill saved, but the bank balance wasn't changed. ${taken.error}`,
                };
          });
        }}
      >
        <Field label="Bill amount" htmlFor="b-amount">
          <MoneyInput
            id="b-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Statement month" htmlFor="b-month">
            <Input
              id="b-month"
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                const next = billDueDate(
                  e.target.value,
                  card.statementDay,
                  card.dueDay,
                );
                if (next) setDue(next);
              }}
              required
            />
          </Field>
          <Field label="Due date" htmlFor="b-due">
            <Input
              id="b-due"
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>
        </div>
        {bill && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={paid}
              onChange={(e) => setPaid(e.target.checked)}
            />
            Paid
          </label>
        )}
        {offerBank && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={fromBank}
              onChange={(e) => setFromBank(e.target.checked)}
            />
            Also take {formatINR(amount)} off the bank balance (now{" "}
            {formatINR(bank)})
          </label>
        )}
        <p className="text-xs text-muted-foreground">
          {paid
            ? "Counts toward this card's milestones."
            : "Shows under Due this month until you mark it paid. Counts toward this card's milestones."}
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : bill ? "Save bill" : "Add bill"}
        </Button>
        {bill && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "dangerGhost"}
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? run(() => deleteBill(bill.id))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Tap again to delete" : "Delete bill"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}
