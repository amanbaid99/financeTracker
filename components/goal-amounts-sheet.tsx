"use client";

import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import type { LockStatus } from "@/lib/locked-sip";
import { cn } from "@/lib/utils";

const TONE: Record<LockStatus["tone"], string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  muted: "text-muted-foreground",
};

type Saved = Promise<{ ok: boolean; error?: string }>;

/**
 * A goal's amounts a month, one per holding under it (or one on the goal),
 * the same on Budget and Goals. What you type stays fixed; the app fills the
 * other goals around it. Use recommended fills the boxes with what the app
 * would give the goal (owner, 31 Dec 2026); Save still saves.
 */
export function GoalAmountsSheet({
  title,
  leaves,
  suggested,
  status,
  needed,
  pinned,
  onSave,
  onRelease,
  onClose,
}: {
  title: string;
  leaves: { holdingId: string | null; name: string; amount: number }[];
  /** What the app recommends for each leaf, in the same order. */
  suggested: number[];
  status: LockStatus | null | undefined;
  /** What the goal needs a month now, when known. */
  needed: number | null;
  /** Any amount here was set by you: offer to give it back to the app. */
  pinned: boolean;
  onSave: (amounts: number[]) => Saved;
  onRelease: () => Saved;
  onClose: () => void;
}) {
  const [values, setValues] = useState<(number | null)[]>(() =>
    leaves.map((l) => l.amount),
  );
  const { pending, run, errorText } = useRun(onClose);
  const total = values.reduce<number>((s, n) => s + (n ?? 0), 0);
  const single = leaves.length === 1;
  const same = suggested.every((n, i) => n === (values[i] ?? 0));
  const recommended = suggested.reduce((t, n) => t + n, 0);
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => onSave(values.map((n) => n ?? 0)));
        }}
      >
        <p className="text-sm text-muted-foreground">
          The app sets this from what the goal needs and how soon. Type an
          amount to keep it fixed; the app fills the other goals around it.
        </p>
        {status && (
          <p className="tabular text-sm">
            <span className={cn("font-medium", TONE[status.tone])}>
              {status.text}
            </span>
            {needed !== null && needed > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · needs {formatINR(needed)} a month now
              </span>
            )}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          disabled={pending || same}
          onClick={() => setValues(suggested)}
        >
          Use recommended: {formatINR(recommended)} a month
        </Button>
        {/* Why recommended can be under what it needs (owner, 1 Jan 2027):
            goals are filled in order, and this one gets what's left. */}
        {needed !== null && recommended < needed && (
          <p
            data-testid="recommended-why"
            className="tabular -mt-2 text-xs text-muted-foreground"
          >
            {formatINR(needed - recommended)} less than it needs: that&apos;s
            all Save and invest has left after the goals above it.
          </p>
        )}
        {leaves.map((l, i) => (
          <Field
            key={l.holdingId ?? "goal"}
            label={single && !l.holdingId ? "Amount a month" : l.name}
            htmlFor={`amt-${i}`}
          >
            <MoneyInput
              id={`amt-${i}`}
              value={values[i]}
              onChange={(n) =>
                setValues((v) => v.map((x, j) => (j === i ? n : x)))
              }
            />
          </Field>
        ))}
        {!single && (
          <p className="tabular flex justify-between text-sm font-semibold">
            <span>Total</span>
            <span>{formatINR(total)}</span>
          </p>
        )}
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {pinned && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() => run(onRelease)}
          >
            Let the app set this
          </Button>
        )}
      </form>
    </Sheet>
  );
}
