"use client";

import Link from "next/link";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatINR } from "@/lib/format";
import {
  selfLoanPerMonth,
  type SelfLoan,
  type SelfLoanEntry,
} from "@/lib/self-loan";
import { addSelfLoanEntry, deleteSelfLoanEntry } from "@/lib/self-loan-actions";
import { cn } from "@/lib/utils";

/**
 * The self loan (owner, 31 Dec 2026): what's left, the month's payback to
 * clear it by the goal's date, and the log. Took out adds to it, Paid back
 * takes off it.
 */
export function SelfLoanSheet({
  loan,
  today,
  onClose,
}: {
  loan: SelfLoan;
  today: string;
  onClose: () => void;
}) {
  const [adding, setAdding] = useState<SelfLoanEntry["kind"] | null>(null);
  const perMonth = selfLoanPerMonth(
    loan.left,
    loan.goal?.clearBy ?? null,
    today,
  );
  const newestFirst = [...loan.entries].reverse();
  return (
    <Sheet title="Self loan" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-muted/60 p-4">
          <p className="text-sm text-muted-foreground">Left to pay back</p>
          <p
            className="tabular text-2xl font-semibold"
            data-testid="self-loan-left"
          >
            {formatINR(Math.max(0, loan.left))}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {loan.left <= 0
              ? "All paid back."
              : perMonth && loan.goal?.clearBy
                ? `${formatINR(perMonth)} a month clears it by ${formatDate(loan.goal.clearBy)}.`
                : "Set a date on its goal to see a month's payback."}
          </p>
          {loan.goal && (
            <Link
              href="/goals"
              className="mt-1 inline-block text-sm text-primary underline"
            >
              Change the date on Goals
            </Link>
          )}
        </div>

        {adding ? (
          <EntryForm
            kind={adding}
            today={today}
            onDone={() => setAdding(null)}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setAdding("took")}
            >
              Took out
            </Button>
            <Button
              type="button"
              className="min-h-11"
              onClick={() => setAdding("paid")}
            >
              Paid back
            </Button>
          </div>
        )}

        <section aria-label="Log" className="space-y-1">
          <h3 className="text-sm font-semibold">Log</h3>
          {newestFirst.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing yet.</p>
          ) : (
            <ul className="divide-y">
              {newestFirst.map((e) => (
                <EntryRow key={e.id} entry={e} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </Sheet>
  );
}

function EntryForm({
  kind,
  today,
  onDone,
}: {
  kind: SelfLoanEntry["kind"];
  today: string;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const { pending, run, errorText } = useRun(onDone);
  const took = kind === "took";
  return (
    <form
      className="space-y-3 rounded-2xl border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          addSelfLoanEntry({
            kind,
            amount: amount ?? 0,
            date,
            note: note.trim() || null,
          }),
        );
      }}
    >
      <p className="text-sm font-medium">
        {took ? "Took out for a payment" : "Paid back from your Budget"}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount" htmlFor="sl-amount">
          <MoneyInput
            id="sl-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        <Field label="Date" htmlFor="sl-date">
          <Input
            id="sl-date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
      </div>
      <Field label="What for (optional)" htmlFor="sl-note">
        <Input
          id="sl-note"
          value={note}
          maxLength={60}
          onChange={(e) => setNote(e.target.value)}
          placeholder={took ? "e.g. Card fees" : "e.g. From January salary"}
        />
      </Field>
      {errorText}
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={onDone}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

function EntryRow({ entry }: { entry: SelfLoanEntry }) {
  const [confirm, setConfirm] = useState(false);
  const { pending, run, errorText } = useRun(() => setConfirm(false));
  const took = entry.kind === "took";
  return (
    <li className="py-2">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            {entry.note ?? (took ? "Took out" : "Paid back")}
          </span>
          <span className="block text-xs text-muted-foreground">
            {took ? "Took out" : "Paid back"}, {formatDate(entry.date)}
          </span>
        </span>
        <span
          className={cn(
            "tabular shrink-0 text-sm font-semibold",
            took ? "text-danger" : "text-success",
          )}
        >
          {took ? "+" : "−"}
          {formatINR(entry.amount)}
        </span>
        <Button
          type="button"
          size="sm"
          variant={confirm ? "destructive" : "ghost"}
          className="min-h-11"
          disabled={pending}
          aria-label={`Remove ${entry.note ?? (took ? "took out" : "paid back")}`}
          onClick={() =>
            confirm
              ? run(() => deleteSelfLoanEntry(entry.id))
              : setConfirm(true)
          }
        >
          {confirm ? "Remove?" : "Remove"}
        </Button>
      </div>
      {errorText}
    </li>
  );
}
