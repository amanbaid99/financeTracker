"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { planPoints } from "@/lib/plan";
import { savePlan } from "@/lib/plan-actions";

/**
 * The plan: a few points you write to follow, shown on Status every time
 * you open the app (owner, 21 Dec 2026). Tap Edit to change them.
 */
export function PlanCard({ text }: { text: string | null }) {
  const [editing, setEditing] = useState(false);
  const points = planPoints(text);
  return (
    <section
      aria-labelledby="plan-title"
      className="surface-card rounded-3xl border bg-card p-4 lg:order-1 lg:col-span-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="plan-title" className="text-base font-semibold">
          The plan
        </h2>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label="Edit the plan"
          className="press inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-medium text-primary"
        >
          <Pencil className="size-3.5" aria-hidden />
          {points.length ? "Edit" : "Write it"}
        </button>
      </div>
      {points.length ? (
        <ol className="mt-1 space-y-2 text-sm leading-relaxed">
          {points.map((p, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="tabular mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <span className="min-w-0 break-words">{p}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">
          A few points to follow, so each time you open the app you see them
          first.
        </p>
      )}
      {editing && <PlanSheet text={text} onClose={() => setEditing(false)} />}
    </section>
  );
}

function PlanSheet({
  text,
  onClose,
}: {
  text: string | null;
  onClose: () => void;
}) {
  const [value, setValue] = useState(text ?? "");
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="The plan" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => savePlan(value));
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Your points</span>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={7}
            maxLength={2000}
            placeholder={
              "One point per line, e.g.\nPay cards in full\nNo new EMIs"
            }
            className="w-full rounded-lg border border-input bg-card px-3 py-2 text-base placeholder:text-muted-foreground sm:text-sm"
          />
          <span className="block text-xs text-muted-foreground">
            One point per line. Leave it empty to clear it.
          </span>
        </label>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}
