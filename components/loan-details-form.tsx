"use client";

import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/input";
import { updateLoanDetails } from "@/lib/loan-management-actions";
import type { Loan } from "@/lib/loans";

/**
 * Edit a loan (owner, 28 Dec 2026: one Edit, one Save). Everything you can
 * change is here: the name, what's left to pay, the EMI, EMI day and rate
 * when it has one, the close-by date, Count in Overall (a person's loan),
 * and Show on Status. Nothing saves until Save.
 */
export function LoanDetailsForm({
  loan,
  left,
  closed = false,
  onDone,
}: {
  loan: Loan;
  /** Left to pay today (for an EMI loan, after the EMIs due so far). */
  left: number;
  closed?: boolean;
  onDone: () => void;
}) {
  const hasEmi = !!loan.emi && loan.emi > 0;
  const self = !!loan.creditItemId;
  // Count in Overall is a choice only for a person's loan: an EMI loan
  // always counts, your own savings never does.
  const overallChoice = !hasEmi && !self && !loan.cardId;
  const [name, setName] = useState(loan.name);
  const [owed, setOwed] = useState<number | null>(left);
  const [emi, setEmi] = useState<number | null>(loan.emi);
  const [emiDay, setEmiDay] = useState(String(loan.emiDay ?? ""));
  const [rate, setRate] = useState(String(loan.ratePct));
  const [closeBy, setCloseBy] = useState(loan.closeBy ?? "");
  const [inOverall, setInOverall] = useState(loan.inOverall !== false);
  const [onStatus, setOnStatus] = useState(!!loan.onStatus);
  const { pending, run, errorText } = useRun(onDone);
  const id = `loan-${loan.id}`;
  return (
    <form
      aria-label={`Edit ${loan.name}`}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          updateLoanDetails({
            id: loan.id,
            name,
            closeBy: closeBy || null,
            onStatus,
            ...(owed !== null && owed !== left && !closed
              ? { outstanding: owed }
              : {}),
            ...(overallChoice ? { inOverall } : {}),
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
      {!closed && (
        <Field
          label="Left to pay"
          htmlFor={`${id}-left`}
          hint={
            self
              ? "Your money coming back on Status changes with it."
              : "Change it to match your lender. It counts from today."
          }
        >
          <MoneyInput
            id={`${id}-left`}
            value={owed}
            onChange={setOwed}
            required
          />
        </Field>
      )}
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
      <div className="space-y-2">
        <Toggle
          checked={onStatus}
          onChange={setOnStatus}
          label="Show on Status"
          hint="Its progress shows on the home screen."
        />
        {overallChoice && (
          <Toggle
            checked={inOverall}
            onChange={setInOverall}
            label="Count in Overall on Status"
            hint={
              inOverall
                ? "What's left comes off the big number."
                : "Left out of the big number. Still under What you owe."
            }
          />
        )}
      </div>
      {errorText}
      <Button type="submit" className="min-h-11 w-full" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 w-full"
        disabled={pending}
        onClick={onDone}
      >
        Cancel
      </Button>
    </form>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm">
      <Checkbox
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        {label}
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}
