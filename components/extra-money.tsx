"use client";

import { useCallback, useState } from "react";
import { Sheet } from "@/components/sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { GoalIcon } from "@/components/goal-icon";
import { useQuickAction } from "@/components/quick-add";
import { clearParam } from "@/lib/clear-param";
import { formatINR } from "@/lib/format";
import { Landmark } from "lucide-react";
import { bankFirst, goalNeed, splitAmount } from "@/lib/goal-split";
import type { TrackedGoal } from "@/lib/tracker";
import { cn } from "@/lib/utils";

type Frequency = "once" | "monthly";

/**
 * "I have extra money": a one-time amount first covers what Status is short
 * (kept in the bank), then the emergency fund, then bills, then goals by date.
 * Each goal gets what it needs next before the one after it gets anything;
 * the rest goes to the furthest goal. A suggestion only; nothing is saved.
 */
export function ExtraMoney({
  goals,
  short = 0,
  autoOpen = false,
}: {
  goals: TrackedGoal[];
  /** What Status is short now (Overall, before EMIs not billed yet). */
  short?: number;
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [amount, setAmount] = useState<number | null>(null);
  const [frequency, setFrequency] = useState<Frequency>("once");
  useQuickAction(
    "extra",
    useCallback(() => setOpen(true), []),
  );
  if (!open) return null;
  const close = () => {
    setOpen(false);
    clearParam("do");
  };
  const { keep, rest } = bankFirst(amount ?? 0, short, frequency);
  const split = amount ? splitAmount(goals, rest, frequency) : null;
  const per = frequency === "monthly" ? " a month" : "";
  return (
    <Sheet title="I have extra money" onClose={close}>
      <div className="space-y-4">
        <Field label="How much?" htmlFor="extra-amount">
          <MoneyInput id="extra-amount" value={amount} onChange={setAmount} />
        </Field>
        <div
          role="group"
          aria-label="How often"
          className="grid grid-cols-2 gap-2"
        >
          {(["once", "monthly"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={frequency === f}
              onClick={() => setFrequency(f)}
              className={cn(
                "min-h-11 rounded-xl border text-sm",
                frequency === f
                  ? "border-primary bg-primary/10 font-medium"
                  : "text-muted-foreground",
              )}
            >
              {f === "once" ? "One time" : "Every month"}
            </button>
          ))}
        </div>
        {split && (
          <div className="space-y-3" aria-live="polite">
            {keep > 0 && (
              <div
                role="group"
                aria-label="Keep in the bank"
                className="flex items-center gap-3 rounded-2xl border px-3 py-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Landmark className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">Keep in the bank</p>
                  <p className="tabular text-xs text-muted-foreground">
                    {keep >= short
                      ? "Covers what Status is short"
                      : `Status is still ${formatINR(short - keep)} short`}
                  </p>
                </div>
                <p className="tabular shrink-0 text-sm font-semibold">
                  {formatINR(keep)}
                </p>
              </div>
            )}
            {rest === 0 ? null : split.parts.length > 0 ? (
              <ul
                aria-label="Where it goes"
                className="divide-y rounded-2xl border px-3"
              >
                {split.parts.map(({ goal, amount: give, extra }) => {
                  const need = goalNeed(goal, frequency);
                  return (
                    <li key={goal.id} className="flex items-center gap-3 py-3">
                      <GoalIcon
                        type={goal.type}
                        className="size-9 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-medium">
                          {goal.name}
                        </p>
                        <p className="tabular text-xs text-muted-foreground">
                          {extra > 0
                            ? `Furthest goal: gets the rest`
                            : give >= need
                              ? `Covers what it needs${per}`
                              : `Needs ${formatINR(need)}${per}`}
                        </p>
                      </div>
                      <p className="tabular shrink-0 text-sm font-semibold">
                        {formatINR(give)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Your goals don&apos;t need{" "}
                {frequency === "once" ? "a one-time amount" : "more a month"}{" "}
                right now.
              </p>
            )}
            {split.left > 0 && split.parts.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {formatINR(split.left)}
                {per} is left over: add a goal with a date to give it a home.
              </p>
            )}
            {split.stillShort > 0 && (
              <p className="text-sm text-muted-foreground">
                Goals still need {formatINR(split.stillShort)}
                {per} more after this.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {short > 0 && frequency === "once"
                ? "What Status is short comes first, so card bills are paid in full. Then the emergency fund and bills, then each goal by date,"
                : "The emergency fund and bills come first, then each goal by date,"}{" "}
              nearest first. Whatever is left goes to your furthest goal. A
              suggestion only. Nothing is saved; add the money to a holding when
              you invest it.
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
