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
  logRepayment,
  removeRepayment,
  setLoanPlan,
} from "@/lib/loans-actions";
import type { Loan } from "@/lib/loans";

/**
 * For a loan with no EMI: log what you paid (amount, day, note) and it
 * comes off what you owe. The log lists every payment; removing one puts
 * its amount back.
 */
export function LoanRepayments({
  loan,
  log,
  today,
}: {
  loan: Loan;
  log: Repayment[];
  today: string;
}) {
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const { pending, run, errorText } = useRun(() => {
    setAmount(null);
    setNote("");
    setDate(today);
    setConfirmId(null);
  });
  const paid = log.reduce((s, p) => s + p.amount, 0);
  const [plan, setPlan] = useState<number | null>(loan.monthlyPlan ?? null);
  const planRun = useRun();
  const planChanged = (plan || null) !== (loan.monthlyPlan ?? null);
  const id = `repay-${loan.id}`;

  return (
    <section
      aria-label="Payments"
      className="space-y-3 rounded-2xl border border-border/60 p-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Payments</h3>
        <span className="tabular text-sm">
          {formatINR(loan.outstanding)} left
        </span>
      </div>
      {/* A plan puts what's left of it this month under Due this month on
          Status; payments logged here count toward it. */}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          planRun.run(() =>
            setLoanPlan({ loanId: loan.id, amount: plan || null }),
          );
        }}
      >
        <Field
          label="Plan to pay each month (optional)"
          htmlFor={`${id}-plan`}
          className="flex-1"
        >
          <MoneyInput id={`${id}-plan`} value={plan} onChange={setPlan} />
        </Field>
        <Button
          type="submit"
          variant="outline"
          className="min-h-11"
          disabled={planRun.pending || !planChanged}
        >
          {planRun.pending ? "Saving…" : "Save"}
        </Button>
      </form>
      {planRun.errorText}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            logRepayment({
              loanId: loan.id,
              amount: amount ?? 0,
              date,
              note: note.trim() || null,
            }),
          );
        }}
      >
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
          {pending ? "Saving…" : "Log payment"}
        </Button>
      </form>
      {log.length > 0 && (
        <div className="space-y-1">
          <p className="tabular text-xs text-muted-foreground">
            {formatINR(paid)} paid in {log.length} payment
            {log.length === 1 ? "" : "s"}
          </p>
          <ul className="divide-y" aria-label="Payment log">
            {log.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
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
                <span className="tabular shrink-0 text-sm font-medium">
                  {formatINR(p.amount)}
                </span>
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
