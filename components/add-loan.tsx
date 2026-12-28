"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

type Lender = "bank" | "person" | "self";

const LENDERS: [Lender, string][] = [
  ["bank", "Bank or card"],
  ["person", "A person"],
  ["self", "My savings"],
];

const LENDER_HINT: Record<Lender, string> = {
  bank: "Counts in Overall on Status and in net worth.",
  person: "Paid back bit by bit, no EMI. Counts in Overall on Status.",
  self: "Money you took from your own savings. It's added as money coming back on Status, goes down as you pay it back, and stays out of net worth.",
};

/**
 * Add a loan (owner, 28 Dec 2026: simple). Who lent it sets the rest: a
 * bank can have an EMI, a person is paid back bit by bit, and your own
 * savings becomes money coming back on Status, linked.
 */
function LoanForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [lender, setLender] = useState<Lender>("bank");
  const [withEmi, setWithEmi] = useState(true);
  const [owed, setOwed] = useState<number | null>(null);
  const [emi, setEmi] = useState<number | null>(null);
  const [emiDay, setEmiDay] = useState("");
  const [left, setLeft] = useState("");
  const [rate, setRate] = useState("");
  const [closeBy, setCloseBy] = useState("");
  const { pending, run, errorText } = useRun(onDone);
  const hasEmi = lender === "bank" && withEmi;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          addLoan({
            name,
            outstanding: owed ?? 0,
            emi: hasEmi ? emi : null,
            emiDay: hasEmi && emiDay ? Number(emiDay) : null,
            monthsLeft: hasEmi && left ? Number(left) : null,
            ratePct: hasEmi && rate ? Number(rate) : 0,
            closeBy: closeBy || null,
            lender,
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
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Who lent it?</legend>
        <Choice
          label="Who lent it?"
          options={LENDERS}
          value={lender}
          onChange={setLender}
        />
        <p className="text-xs text-muted-foreground">{LENDER_HINT[lender]}</p>
      </fieldset>
      <Field label="Left to pay" htmlFor="loan-new-owed">
        <MoneyInput
          id="loan-new-owed"
          value={owed}
          onChange={setOwed}
          required
        />
      </Field>
      {lender === "bank" && (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Do you pay an EMI?</legend>
          <Choice
            label="Do you pay an EMI?"
            options={[
              [true, "Yes"],
              [false, "No"],
            ]}
            value={withEmi}
            onChange={setWithEmi}
          />
        </fieldset>
      )}
      {hasEmi && (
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
      )}
      <details className="rounded-2xl border border-border/60 px-3">
        <summary className="press min-h-11 cursor-pointer py-3 text-sm font-medium">
          More details (optional)
        </summary>
        <div className="space-y-4 pb-3">
          {hasEmi && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-3">
                <Field label="EMIs left" htmlFor="loan-new-left">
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
                <Field label="Interest %" htmlFor="loan-new-rate">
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
              <p className="text-xs text-muted-foreground">
                Needed for the end date and what a prepayment saves.
              </p>
            </div>
          )}
          <Field
            label="Close it by"
            htmlFor="loan-new-close"
            hint="Shows what to set aside a month to close it by then."
          >
            <Input
              id="loan-new-close"
              type="date"
              value={closeBy}
              onChange={(e) => setCloseBy(e.target.value)}
            />
          </Field>
        </div>
      </details>
      {errorText}
      <Button
        type="submit"
        className="min-h-11 w-full"
        disabled={pending || !name.trim() || !owed || (hasEmi && !emi)}
      >
        {pending ? "Saving…" : "Add loan"}
      </Button>
    </form>
  );
}

/** A row of choices, one picked (segmented control). */
export function Choice<T extends string | boolean>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-xl bg-muted p-1"
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {options.map(([v, text]) => (
        <button
          key={String(v)}
          type="button"
          role="radio"
          aria-checked={value === v}
          className="min-h-10 rounded-lg px-1 text-sm aria-checked:bg-card aria-checked:font-medium aria-checked:shadow-sm"
          onClick={() => onChange(v)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
