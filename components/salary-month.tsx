"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { formatDate, formatINR } from "@/lib/format";
import type { SalaryMonthState } from "@/lib/salary-month";
import { startSalaryMonth, undoSalaryMonth } from "@/lib/salary-month-actions";

/**
 * Status: when the salary lands, start the salary month (Budget's lines go
 * into Due this month), or Undo for a day after.
 */
export function SalaryMonth({ state }: { state: SalaryMonthState }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  if (state.kind === "none") return null;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError("");
      try {
        const res = await fn();
        if (!res.ok) setError(res.error ?? "Try again.");
        router.refresh();
      } catch {
        setError("Couldn't reach Tracker. Try again.");
      }
    });

  if (state.kind === "undo")
    return (
      <section
        aria-label="Salary month"
        className="surface-card flex items-center justify-between gap-3 rounded-3xl border border-border/60 bg-card p-4 text-sm lg:order-1 lg:col-span-2"
      >
        <p>
          Salary month started: {state.count}{" "}
          {state.count === 1 ? "item" : "items"},{" "}
          <span className="tabular font-medium">{formatINR(state.total)}</span>{" "}
          in Due this month.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-10 shrink-0"
          disabled={pending}
          onClick={() => run(() => undoSalaryMonth(state.batch))}
        >
          {pending ? "Undoing…" : "Undo"}
        </Button>
        {error && <p className="text-xs text-danger">{error}</p>}
      </section>
    );

  const { salary, items, total } = state;
  return (
    <section
      aria-label="Salary month"
      className="surface-card space-y-3 rounded-3xl border border-primary/40 bg-card p-4 text-sm lg:order-1 lg:col-span-2"
    >
      <div className="space-y-1">
        <p className="font-medium">
          {salary.known ? "Salary came in" : "Is this your salary?"}{" "}
          <span className="tabular">{formatINR(salary.amount)}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          From {salary.party}, {formatDate(salary.on)}.
        </p>
      </div>
      <p>
        Start the salary month to put {items.length} Budget{" "}
        {items.length === 1 ? "line" : "lines"} in Due this month (
        <span className="tabular font-medium">{formatINR(total)}</span>), then
        tick each one off as you pay. Personal stays out.
      </p>
      <button
        type="button"
        className="press min-h-11 text-xs text-primary underline underline-offset-4"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? "Hide the lines" : "See the lines"}
      </button>
      {open && (
        <ul
          className="divide-y rounded-2xl bg-muted px-3"
          aria-label="Salary month lines"
        >
          {items.map((i) => (
            <li key={i.label} className="flex justify-between gap-2 py-2">
              <span className="min-w-0 break-words">{i.label}</span>
              <span className="tabular shrink-0">{formatINR(i.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <Button
        type="button"
        className="min-h-11 w-full"
        disabled={pending}
        onClick={() =>
          run(() => startSalaryMonth({ party: salary.party, on: salary.on }))
        }
      >
        {pending
          ? "Starting…"
          : salary.known
            ? "Start salary month"
            : "Yes, start salary month"}
      </Button>
      {!salary.known && (
        <p className="text-xs text-muted-foreground">
          After this, money from {salary.party} counts as your salary, whatever
          the amount.
        </p>
      )}
    </section>
  );
}
