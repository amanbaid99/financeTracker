"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatDate, formatINR } from "@/lib/format";
import { addFixedCosts, undoFixedCosts } from "@/lib/money-item-actions";
import { monthName, type PaydayState } from "@/lib/payday";

const button =
  "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium disabled:opacity-60";

/** A small line on Status: add this month's fixed costs to To pay, or Undo. */
export function Payday({ state }: { state: PaydayState }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (state.kind === "none") return null;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError("");
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Try again.");
      router.refresh();
    });

  const month = monthName(state.month);
  if (state.kind === "undo")
    return (
      <div className="space-y-1 rounded-2xl border border-border/60 bg-card p-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <p>
            {month} fixed costs added to To pay:{" "}
            <span className="font-medium">{formatINR(state.total)}</span>
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => undoFixedCosts(state.month))}
            className={`${button} border border-border`}
          >
            {pending ? "Undoing…" : "Undo"}
          </button>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    );

  const names = state.costs.map((c) => c.label);
  const shown =
    names.length > 4
      ? `${names.slice(0, 4).join(", ")} and ${names.length - 4} more`
      : names.join(", ");
  return (
    <div className="space-y-1 rounded-2xl border border-border/60 bg-card p-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <p>
          {state.salary
            ? `Salary came in: ${formatINR(state.salary.amount)} on ${formatDate(state.salary.on)}. `
            : "Got paid? "}
          Add {month} fixed costs to To pay:{" "}
          <span className="font-medium">{formatINR(state.total)}</span>
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => addFixedCosts(state.month))}
          className={`${button} bg-primary text-primary-foreground`}
        >
          {pending ? "Adding…" : "Add"}
        </button>
      </div>
      <p className="text-xs text-muted-foreground">{shown}</p>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
