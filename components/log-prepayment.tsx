"use client";

import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { logPrepayment } from "@/lib/loans-actions";
import type { Loan } from "@/lib/loans";

/**
 * Paid a prepayment? Log it (owner, 28 Dec 2026): amount, day and a note,
 * and it comes off what's left.
 */
export function LogPrepayment({
  loan,
  today,
  amount: suggested,
  onSaved,
}: {
  loan: Loan;
  today: string;
  /** The amount from the prepayment check; you still press Log. */
  amount: number | null;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(suggested);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const { pending, run, errorText } = useRun(onSaved);
  const id = `prepay-log-${loan.id}`;
  return (
    <form
      aria-label="Log a prepayment"
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          logPrepayment({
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
        {pending ? "Saving…" : "Log prepayment"}
      </Button>
    </form>
  );
}
