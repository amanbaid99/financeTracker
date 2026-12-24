"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import type { SalaryMonthState } from "@/lib/salary-month";
import {
  skipSalaryMonth,
  startSalaryMonth,
  undoSalaryMonth,
} from "@/lib/salary-month-actions";

/**
 * Status: when the salary lands, start the salary month (Budget's lines go
 * into Due this month), or Undo for a day after.
 */
export function SalaryMonth({ state }: { state: SalaryMonthState }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  // "Added" hides itself after 10 seconds (owner), once per salary month.
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const batch = state.kind === "undo" ? state.batch : null;
  useEffect(() => {
    if (!batch) return;
    const t = setTimeout(() => setHiddenFor(batch), 10_000);
    return () => clearTimeout(t);
  }, [batch]);
  if (state.kind === "none" || (batch && hiddenFor === batch)) return null;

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
          {state.count} salary {state.count === 1 ? "bill" : "bills"} added to
          Due this month.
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
  // Short on purpose (owner): the amount, one question, Start or Skip. The
  // lines show up in Due this month once started, with Undo for a day.
  return (
    <section
      aria-label="Salary month"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4 text-sm lg:order-1 lg:col-span-2"
    >
      <div>
        <p className="font-medium">
          Salary <span className="tabular">{formatINR(salary.amount)}</span>{" "}
          came in
        </p>
        <p className="text-muted-foreground">
          Add {items.length} Budget {items.length === 1 ? "bill" : "bills"} (
          <span className="tabular">{formatINR(total)}</span>) to Due this
          month?
        </p>
      </div>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() => startSalaryMonth({ party: salary.party, on: salary.on }))
          }
        >
          {pending ? "Saving…" : "Start"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(() => skipSalaryMonth(salary.on))}
        >
          Skip
        </Button>
      </div>
    </section>
  );
}
