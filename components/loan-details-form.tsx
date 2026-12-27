"use client";

import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateLoanDetails } from "@/lib/loan-management-actions";
import type { Loan } from "@/lib/loans";

/**
 * Edit a loan from its own sheet (owner, 21 Dec 2026): the name, the date to
 * close it by (26 Dec 2026), and the EMI, EMI day and interest rate when it
 * has an EMI. The balance is changed with Change on the sheet.
 */
export function LoanDetailsForm({
  loan,
  onDone,
}: {
  loan: Loan;
  onDone: () => void;
}) {
  const hasEmi = !!loan.emi && loan.emi > 0;
  const [name, setName] = useState(loan.name);
  const [emi, setEmi] = useState<number | null>(loan.emi);
  const [emiDay, setEmiDay] = useState(String(loan.emiDay ?? ""));
  const [rate, setRate] = useState(String(loan.ratePct));
  const [closeBy, setCloseBy] = useState(loan.closeBy ?? "");
  const { pending, run, errorText } = useRun(onDone);
  const id = `loan-${loan.id}`;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          updateLoanDetails({
            id: loan.id,
            name,
            closeBy: closeBy || null,
            ...(hasEmi
              ? {
                  emi: emi ?? 0,
                  emiDay: Number(emiDay),
                  ratePct: Number(rate),
                }
              : {}),
          }),
        );
      }}
    >
      <Field label="Name" htmlFor={`${id}-name`}>
        <Input
          id={`${id}-name`}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </Field>
      {hasEmi && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="EMI" htmlFor={`${id}-emi`}>
              <MoneyInput
                id={`${id}-emi`}
                value={emi}
                onChange={setEmi}
                required
              />
            </Field>
            <Field label="EMI day" htmlFor={`${id}-day`}>
              <Input
                id={`${id}-day`}
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                value={emiDay}
                onChange={(e) => setEmiDay(e.target.value)}
                required
              />
            </Field>
          </div>
          <Field label="Interest rate (% a year)" htmlFor={`${id}-rate`}>
            <Input
              id={`${id}-rate`}
              type="number"
              inputMode="decimal"
              step="0.01"
              min={0}
              max={60}
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              required
            />
          </Field>
        </>
      )}
      <Field
        label="Close it by (optional)"
        htmlFor={`${id}-close`}
        hint="Shows what to set aside a month to close it by then."
      >
        <Input
          id={`${id}-close`}
          type="date"
          value={closeBy}
          onChange={(e) => setCloseBy(e.target.value)}
        />
      </Field>
      {errorText}
      <Button type="submit" className="min-h-11 w-full" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full"
        disabled={pending}
        onClick={onDone}
      >
        Cancel
      </Button>
    </form>
  );
}
