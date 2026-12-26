"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/input";
import { addLoan } from "@/lib/loans-actions";

/**
 * What you owe: Add a loan directly, no goal (owner, 24 Dec 2026). With an
 * EMI, or none for money owed to someone that's paid back bit by bit.
 */
export function AddLoan() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11"
        aria-label="Add a loan"
        onClick={() => setOpen(true)}
      >
        <Plus className="size-4" aria-hidden />
        Add
      </Button>
      {open && (
        <Sheet title="Add a loan" onClose={() => setOpen(false)}>
          <LoanForm onDone={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}

function LoanForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [withEmi, setWithEmi] = useState(true);
  const [owed, setOwed] = useState<number | null>(null);
  const [emi, setEmi] = useState<number | null>(null);
  const [emiDay, setEmiDay] = useState("");
  const [left, setLeft] = useState("");
  const [rate, setRate] = useState("");
  const [closeBy, setCloseBy] = useState("");
  const [inOverall, setInOverall] = useState(true);
  const { pending, run, errorText } = useRun(onDone);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          addLoan({
            name,
            outstanding: owed ?? 0,
            emi: withEmi ? emi : null,
            emiDay: withEmi && emiDay ? Number(emiDay) : null,
            monthsLeft: withEmi && left ? Number(left) : null,
            ratePct: withEmi && rate ? Number(rate) : 0,
            closeBy: closeBy || null,
            inOverall,
          }),
        );
      }}
    >
      <Field label="Name" htmlFor="loan-new-name">
        <Input
          id="loan-new-name"
          value={name}
          maxLength={60}
          placeholder="For example, Car loan"
          onChange={(e) => setName(e.target.value)}
          required
        />
      </Field>
      <div
        role="radiogroup"
        aria-label="Does it have an EMI?"
        className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
      >
        {(
          [
            [true, "With EMI"],
            [false, "No EMI"],
          ] as const
        ).map(([v, label]) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={withEmi === v}
            className="min-h-10 rounded-lg text-sm aria-checked:bg-card aria-checked:font-medium aria-checked:shadow-sm"
            onClick={() => setWithEmi(v)}
          >
            {label}
          </button>
        ))}
      </div>
      <Field label="What you owe now" htmlFor="loan-new-owed">
        <MoneyInput
          id="loan-new-owed"
          value={owed}
          onChange={setOwed}
          required
        />
      </Field>
      {withEmi ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="EMI amount" htmlFor="loan-new-emi">
              <MoneyInput
                id="loan-new-emi"
                value={emi}
                onChange={setEmi}
                required
              />
            </Field>
            <Field label="EMI date" htmlFor="loan-new-day">
              <Input
                id="loan-new-day"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                placeholder="5"
                value={emiDay}
                onChange={(e) => setEmiDay(e.target.value)}
                required
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="EMIs left (optional)" htmlFor="loan-new-left">
              <Input
                id="loan-new-left"
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                value={left}
                onChange={(e) => setLeft(e.target.value)}
              />
            </Field>
            <Field label="Interest % (optional)" htmlFor="loan-new-rate">
              <Input
                id="loan-new-rate"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                max={60}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </Field>
          </div>
        </>
      ) : (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <Checkbox
            checked={inOverall}
            onChange={(e) => setInOverall(e.target.checked)}
          />
          Count it in Overall on Status
        </label>
      )}
      <Field
        label="Close it by (optional)"
        htmlFor="loan-new-close"
        hint="The loan then shows what to set aside a month."
      >
        <Input
          id="loan-new-close"
          type="date"
          value={closeBy}
          onChange={(e) => setCloseBy(e.target.value)}
        />
      </Field>
      {errorText}
      <Button
        type="submit"
        className="min-h-11 w-full"
        disabled={pending || !name.trim() || !owed || (withEmi && !emi)}
      >
        {pending ? "Saving…" : "Add loan"}
      </Button>
    </form>
  );
}
