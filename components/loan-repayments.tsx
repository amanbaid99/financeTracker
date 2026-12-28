"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Repayment } from "@/lib/data";
import { formatDate, formatINR } from "@/lib/format";
import {
  editRepayment,
  logRepayment,
  removeRepayment,
} from "@/lib/loans-actions";
import type { Loan } from "@/lib/loans";

/**
 * For a loan with no EMI: log what you paid (amount, day, note) and it
 * comes off what you owe. The log lists every payment; tap one to change
 * it, and removing one puts its amount back.
 */
export function LoanRepayments({
  loan,
  log,
  today,
  amount: suggested = null,
  onSaved,
  folded = false,
  prepay = false,
}: {
  /** Show one Log payment button that opens the form (the loan sheet). */
  folded?: boolean;
  /** A prepayment on a loan with an EMI: just the form, no log. */
  prepay?: boolean;
  loan: Loan;
  log: Repayment[];
  today: string;
  /** Fill the amount in (a suggestion from Status); you still press Log. */
  amount?: number | null;
  /** After a payment is logged. */
  onSaved?: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(suggested);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const reset = () => {
    setAmount(null);
    setNote("");
    setDate(today);
    setConfirmId(null);
    setEditId(null);
  };
  const [open, setOpen] = useState(!folded);
  const { pending, run, errorText } = useRun(() => {
    reset();
    if (folded) setOpen(false);
    onSaved?.();
  });
  const startEdit = (p: Repayment) => {
    setOpen(true);
    setEditId(p.id);
    setAmount(p.amount);
    setDate(p.date);
    setNote(p.note ?? "");
    setConfirmId(null);
  };
  const paid = log.reduce((s, p) => s + p.amount, 0);
  const id = `repay-${loan.id}`;

  return (
    <section
      aria-label={prepay ? "Log a prepayment" : "Payments"}
      className={
        prepay
          ? "space-y-3"
          : "space-y-3 rounded-2xl border border-border/60 p-3"
      }
    >
      {!open ? (
        <Button
          type="button"
          className="min-h-11 w-full"
          onClick={() => setOpen(true)}
        >
          Log payment
        </Button>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = {
              amount: amount ?? 0,
              date,
              note: note.trim() || null,
            };
            run(() =>
              editId
                ? editRepayment({ id: editId, ...fields })
                : logRepayment({ loanId: loan.id, ...fields, prepay }),
            );
          }}
        >
          {editId && <p className="text-sm font-medium">Change this payment</p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount paid" htmlFor={`${id}-amount`}>
              <MoneyInput
                id={`${id}-amount`}
                value={amount}
                onChange={setAmount}
                required
              />
            </Field>
            <Field label="Paid on" htmlFor={`${id}-date`}>
              <Input
                id={`${id}-date`}
                type="date"
                value={date}
                max={today}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </Field>
          </div>
          <Field label="Note (optional)" htmlFor={`${id}-note`}>
            <Input
              id={`${id}-note`}
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          {errorText}
          <Button
            type="submit"
            className="min-h-11 w-full"
            disabled={pending || !amount}
          >
            {pending
              ? "Saving…"
              : editId
                ? "Save changes"
                : prepay
                  ? "Log prepayment"
                  : "Log payment"}
          </Button>
          {(editId || folded) && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 w-full"
              disabled={pending}
              onClick={() => {
                reset();
                if (folded) setOpen(false);
              }}
            >
              Cancel
            </Button>
          )}
        </form>
      )}
      {!prepay && log.length > 0 && (
        <div className="space-y-1">
          <p className="tabular text-xs text-muted-foreground">
            {formatINR(paid)} paid in {log.length} payment
            {log.length === 1 ? "" : "s"}
          </p>
          <ul className="divide-y" aria-label="Payment log">
            {log.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <button
                  type="button"
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
                  disabled={pending}
                  aria-label={`Edit the ${formatDate(p.date)} payment`}
                  aria-pressed={editId === p.id}
                  onClick={() => startEdit(p)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm">
                      {p.note ?? formatDate(p.date)}
                    </span>
                    {p.note && (
                      <span className="block text-xs text-muted-foreground">
                        {formatDate(p.date)}
                      </span>
                    )}
                  </span>
                  <span
                    className={`tabular shrink-0 text-sm font-medium ${editId === p.id ? "text-primary" : ""}`}
                  >
                    {formatINR(p.amount)}
                  </span>
                </button>
                <Button
                  type="button"
                  size="sm"
                  variant={confirmId === p.id ? "destructive" : "ghost"}
                  className={
                    confirmId === p.id
                      ? "min-h-11 shrink-0"
                      : "-mr-2 size-11 shrink-0 p-0 text-muted-foreground"
                  }
                  disabled={pending}
                  aria-label={
                    confirmId === p.id
                      ? `Tap again to remove the ${formatDate(p.date)} payment`
                      : `Remove the ${formatDate(p.date)} payment`
                  }
                  onClick={() =>
                    confirmId === p.id
                      ? run(() => removeRepayment(p.id))
                      : setConfirmId(p.id)
                  }
                >
                  {confirmId === p.id ? (
                    "Remove"
                  ) : (
                    <Trash2 className="size-4" aria-hidden />
                  )}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
