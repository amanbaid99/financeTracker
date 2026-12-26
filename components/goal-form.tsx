"use client";

import { Calculator, ChevronLeft } from "lucide-react";
import { useState, useTransition } from "react";
import { DraftBanner, useDraft } from "@/components/use-draft";
import { Field } from "@/components/forms/field";
import {
  BillsEditor,
  newBillKey,
  type BillRow,
} from "@/components/bills-editor";
import { GoalCalculator } from "@/components/goal-calculator";
import { GoalIcon } from "@/components/goal-icon";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/input";
import { saveGoal } from "@/lib/actions";
import { formatINR } from "@/lib/format";
import {
  asGoalType,
  GOAL_TYPES,
  goalTypeInfo,
  type GoalType,
} from "@/lib/goal-types";
import type { TrackedGoal } from "@/lib/tracker";
import { cn } from "@/lib/utils";

const num = (s: string) => (s.trim() === "" ? null : Number(s));

export function GoalForm({
  goal,
  today,
  onSaved,
  initial,
}: {
  goal: TrackedGoal | null;
  today: string;
  onSaved: (id: string) => void;
  /** Start with these filled in (from a suggestion); nothing saves until you do. */
  initial?: { targetDate?: string; target?: number; name?: string };
}) {
  const [type, setType] = useState<GoalType | null>(
    goal ? asGoalType(goal.type) : null,
  );
  const info = type ? goalTypeInfo(type) : null;
  const isBills = type === "bills_fund";
  // A fund: a set amount each month, no target or date.
  const isFund = type === "savings_fund";
  // Always keep this much: offered on goals you name yourself.
  const canKeep = type === "custom";
  // Emergency funds and bills funds always come first.
  const canRank = !!type && !isBills && !isFund && type !== "emergency_fund";

  const [name, setName] = useState(goal?.name ?? initial?.name ?? "");
  const [target, setTarget] = useState<number | null>(
    initial?.target ?? (goal ? goal.target : null),
  );
  const [calc, setCalc] = useState(false);
  // The growth line opens to its controls on Change.
  const [editGrowth, setEditGrowth] = useState(false);
  const [noDate, setNoDate] = useState(
    initial?.targetDate ? false : goal ? !goal.targetDate : false,
  );
  const [date, setDate] = useState(
    initial?.targetDate ?? goal?.targetDate ?? "",
  );
  const [inflate, setInflate] = useState(
    goal ? goal.targetType !== "future" && !!goal.inflationPct : true,
  );
  // An emergency fund by months of fixed costs (the default) or an amount.
  const [efByAmount, setEfByAmount] = useState(
    !!goal && goal.type === "emergency_fund" && !goal.emergencyTargetMonths,
  );
  const [efMonths, setEfMonths] = useState(
    goal?.emergencyTargetMonths ? String(goal.emergencyTargetMonths) : "",
  );
  // A month of costs, from the target the Budget last gave this goal.
  const efPerMonth =
    goal?.emergencyTargetMonths && goal.target > 0
      ? Math.round(goal.target / goal.emergencyTargetMonths)
      : null;
  const [planning, setPlanning] = useState({
    retirementSpending: goal?.retirementSpending,
    emergencyTargetMonths: goal?.emergencyTargetMonths,
    targetType: goal?.targetType ?? "today",
    priorityLevel: goal?.priorityLevel ?? "medium",
    goalCategory:
      goal?.goalCategory ??
      (["emergency_fund", "bills_fund"].includes(goal?.type ?? "")
        ? "essential"
        : "flexible"),
    minimumMonthly: goal?.minimumMonthly ?? 0,
    expectedReturnPct: goal?.expectedReturnPct ?? null,
    completed: goal?.completed ?? false,
    emergencyReserve: goal?.emergencyReserve ?? 0,
    emergencyReserveDate: goal?.emergencyReserveDate ?? null,
    fundMonthly: goal?.fundMonthly,
    keepFull: goal?.keepFull ?? false,
  });

  const keeping = canKeep && !!planning.keepFull;
  const [inflation, setInflation] = useState(
    String(
      goal?.inflationPct ??
        (goal ? goalTypeInfo(goal.type).inflation || 6 : ""),
    ),
  );
  const [bills, setBills] = useState<BillRow[]>(
    () =>
      goal?.bills?.map((b) => ({
        key: newBillKey(),
        name: b.name,
        amount: b.amount,
        everyMonths: b.everyMonths,
        // Show the rolled-forward date, not one that has already passed.
        nextDue:
          goal.billsFund?.bills.find((x) => x.id === b.id)?.due ?? b.nextDue,
      })) ?? [],
  );
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  // A new goal keeps a draft on this device until it's saved.
  const values = {
    type,
    name,
    target,
    noDate,
    date,
    inflate,
    inflation,
    planning,
    bills,
  };
  const drafts = useDraft(
    goal || initial ? null : "draft:new-goal",
    values,
    !type,
  );
  const restoreDraft = () => {
    const d = drafts.draft!;
    setType(d.type);
    setName(d.name);
    setTarget(d.target);
    setNoDate(d.noDate);
    setDate(d.date);
    setInflate(d.inflate);
    setInflation(d.inflation);
    if (d.planning) setPlanning(d.planning);
    setBills(d.bills);
    drafts.restore();
  };
  const draftBanner = drafts.draft && (
    <DraftBanner
      what={`goal${drafts.draft.name ? ` (${drafts.draft.name})` : ""}`}
      onRestore={restoreDraft}
      onDiscard={drafts.discard}
    />
  );

  if (!type || !info) {
    return (
      <div className="space-y-3">
        {draftBanner}
        <p className="text-sm text-muted-foreground">
          What are you working toward?
        </p>
        {/* One compact list (owner, 26 Dec 2026: simpler form). */}
        <ul className="surface-card divide-y overflow-hidden rounded-3xl border border-border/60 bg-card">
          {/* Loans aren't goals (owner, 26 Dec 2026): add them under What
              you owe, with an optional Close it by date. */}
          {GOAL_TYPES.map((t) => (
            <li key={t.value}>
              <button
                type="button"
                onClick={() => {
                  setType(t.value);
                  setPlanning((p) => ({
                    ...p,
                    goalCategory: ["emergency_fund", "bills_fund"].includes(
                      t.value,
                    )
                      ? "essential"
                      : "flexible",
                  }));
                  if (!name)
                    setName(
                      t.value === "custom"
                        ? ""
                        : t.value === "bills_fund"
                          ? "Bills fund"
                          : t.label,
                    );
                  if (!inflation) setInflation(String(t.inflation || 6));
                  setInflate(t.inflation > 0);
                }}
                className="press flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60"
              >
                <GoalIcon type={t.value} tinted className="size-9 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{t.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {t.blurb}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Paying off a loan? Add it under What you owe on Goals, with a date to
          close it by.
        </p>
      </div>
    );
  }

  function submit() {
    setError("");
    start(async () => {
      const res = await saveGoal({
        id: goal?.id ?? null,
        type: type!,
        name,
        target: isFund
          ? 0
          : type === "emergency_fund" && planning.emergencyTargetMonths
            ? (efPerMonth ?? 0) * planning.emergencyTargetMonths
            : (target ?? 0),
        targetDate:
          isBills || isFund || noDate || keeping ? null : date || null,
        inflationPct:
          !isBills &&
          !isFund &&
          !(type === "emergency_fund" && planning.emergencyTargetMonths) &&
          inflate &&
          !noDate &&
          !keeping
            ? (num(inflation) ?? 0)
            : null,
        niceToHave: canRank && planning.priorityLevel === "low",
        planningSettings: {
          ...planning,
          keepFull: keeping,
          targetType: planning.targetType as "today" | "future",
          priorityLevel: planning.priorityLevel as "high" | "medium" | "low",
          goalCategory: planning.goalCategory as "essential" | "flexible",
        },
        bills: isBills
          ? bills.map((b) => ({
              name: b.name,
              amount: b.amount ?? 0,
              everyMonths: b.everyMonths,
              nextDue: b.nextDue,
            }))
          : null,
      });
      if (!res.ok) return setError(res.error);
      drafts.clear();
      onSaved(res.id!);
    });
  }

  return (
    <form
      className="space-y-4 lg:max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {draftBanner}
      <div className="flex items-center gap-3">
        <GoalIcon type={type} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{info.label}</p>
          <p className="text-xs text-muted-foreground">{info.blurb}</p>
        </div>
        {!goal && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setType(null)}
          >
            <ChevronLeft /> Change
          </Button>
        )}
      </div>

      <Field label="Name" htmlFor="g-name">
        <Input
          id="g-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
        />
      </Field>

      {isFund ? (
        <Field
          label="Each month"
          htmlFor="g-fund-monthly"
          hint="Budget sets this much aside for it from Save and invest. No target or date."
        >
          <MoneyInput
            id="g-fund-monthly"
            value={planning.fundMonthly ?? null}
            onChange={(v) =>
              setPlanning((p) => ({ ...p, fundMonthly: v ?? undefined }))
            }
            placeholder="e.g. 3,000"
            required
          />
        </Field>
      ) : isBills ? (
        <>
          {(goal?.emergencyReserve ?? 0) > 0 && (
            <div className="space-y-3">
              <Field label="Emergency reserve" htmlFor="g-reserve">
                <MoneyInput
                  id="g-reserve"
                  value={planning.emergencyReserve}
                  onChange={(v) =>
                    setPlanning((p) => ({ ...p, emergencyReserve: v ?? 0 }))
                  }
                />
              </Field>
              <Field label="Build reserve by" htmlFor="g-reserve-date">
                <Input
                  id="g-reserve-date"
                  type="date"
                  value={planning.emergencyReserveDate ?? ""}
                  onChange={(e) =>
                    setPlanning((p) => ({
                      ...p,
                      emergencyReserveDate: e.target.value || null,
                    }))
                  }
                />
              </Field>
            </div>
          )}
          <BillsEditor rows={bills} onChange={setBills} />
        </>
      ) : type === "emergency_fund" ? (
        // Months of fixed costs, or an amount: one at a time (owner, 26 Dec
        // 2026).
        <div className="space-y-2">
          {!efByAmount ? (
            <>
              <Field
                label="Months of fixed costs"
                htmlFor="g-ef-months"
                hint="Your Budget's fixed costs and EMIs a month, times this."
              >
                <Input
                  id="g-ef-months"
                  inputMode="numeric"
                  value={efMonths}
                  onChange={(e) => {
                    const text = e.target.value.replace(/\D/g, "").slice(0, 2);
                    setEfMonths(text);
                    const n = Number(text);
                    setPlanning((p) => ({
                      ...p,
                      emergencyTargetMonths: n >= 1 && n <= 36 ? n : undefined,
                    }));
                  }}
                  placeholder="e.g. 6"
                  required
                />
              </Field>
              {planning.emergencyTargetMonths ? (
                <p className="text-sm">
                  Target:{" "}
                  <b className="tabular">
                    {efPerMonth
                      ? formatINR(efPerMonth * planning.emergencyTargetMonths)
                      : "worked out from your Budget once saved"}
                  </b>
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setEfByAmount(true);
                  setEfMonths("");
                  setPlanning((p) => ({
                    ...p,
                    emergencyTargetMonths: undefined,
                  }));
                }}
                className="press min-h-11 text-sm font-medium text-primary"
              >
                Type an amount instead
              </button>
            </>
          ) : (
            <>
              <Field
                label="How much do you need?"
                htmlFor="g-target"
                hint="Usually 6 months of your expenses."
              >
                <MoneyInput
                  id="g-target"
                  value={target}
                  onChange={setTarget}
                  placeholder="e.g. 3,00,000"
                  required
                />
              </Field>
              <button
                type="button"
                onClick={() => setEfByAmount(false)}
                className="press min-h-11 text-sm font-medium text-primary"
              >
                Use months of fixed costs instead
              </button>
            </>
          )}
        </div>
      ) : (
        <Field label="How much do you need?" htmlFor="g-target">
          <MoneyInput
            id="g-target"
            value={target}
            onChange={setTarget}
            placeholder="e.g. 20,00,000"
            required
          />
          <button
            type="button"
            onClick={() => setCalc(true)}
            className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-primary"
          >
            <Calculator className="size-4" aria-hidden /> Not sure? Work it out
          </button>
        </Field>
      )}

      {canKeep && (
        <label className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={keeping}
            onChange={(e) =>
              setPlanning((p) => ({ ...p, keepFull: e.target.checked }))
            }
          />
          <span>
            Always keep this much
            <span className="block text-xs text-muted-foreground">
              No date. Budget tops it back up to this amount after you use some.
            </span>
          </span>
        </label>
      )}

      {!isBills && !isFund && !keeping && (
        <div className="space-y-2">
          <Field label="By when?" htmlFor="g-date">
            <Input
              id="g-date"
              type="date"
              value={date}
              min={today}
              onChange={(e) => setDate(e.target.value)}
              disabled={noDate}
              required={!noDate}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={noDate}
              onChange={(e) => setNoDate(e.target.checked)}
            />
            No fixed date: tell me when I&apos;ll get there
          </label>
        </div>
      )}

      {!isBills &&
        !isFund &&
        !noDate &&
        !keeping &&
        !(type === "emergency_fund" && planning.emergencyTargetMonths) && (
          // One quiet line (owner, 26 Dec 2026): the type's usual rate,
          // with Change to edit it or turn it off.
          <div className="space-y-2">
            {!editGrowth ? (
              <p className="text-xs text-muted-foreground">
                {inflate
                  ? `Grows ${num(inflation) ?? 0}% a year with prices`
                  : "Stays as typed, no growth with prices"}{" "}
                ·{" "}
                <button
                  type="button"
                  onClick={() => setEditGrowth(true)}
                  aria-label="Change how the target grows with prices"
                  className="press font-medium text-primary underline underline-offset-4"
                >
                  Change
                </button>
              </p>
            ) : (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={inflate}
                    onChange={(e) => {
                      setInflate(e.target.checked);
                      setPlanning((p) => ({
                        ...p,
                        targetType: e.target.checked ? "today" : "future",
                      }));
                    }}
                  />
                  Prices will rise: grow the target with inflation
                </label>
                {inflate && (
                  <div className="flex items-center gap-2 pl-6 text-sm">
                    <Input
                      aria-label="Inflation, % a year"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={20}
                      step={0.5}
                      value={inflation}
                      onChange={(e) => setInflation(e.target.value)}
                      className="w-20"
                    />
                    % a year
                  </div>
                )}
              </>
            )}
          </div>
        )}

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-danger-soft p-2 text-sm text-danger"
        >
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending} className={cn("w-full")}>
        {pending ? "Saving…" : goal ? "Save goal" : "Create goal"}
      </Button>
      {calc && type && (
        <GoalCalculator
          goalType={type}
          today={today}
          onClose={() => setCalc(false)}
          onUse={(r) => {
            // Fill the form in; the person checks it and saves.
            setTarget(r.target);
            if (r.targetDate) {
              setNoDate(false);
              setDate(r.targetDate);
            } else setNoDate(true);
            setInflate(r.inflationPct > 0);
            setPlanning((p) => ({
              ...p,
              targetType: r.inflationPct > 0 ? "today" : "future",
            }));
            if (r.inflationPct > 0) setInflation(String(r.inflationPct));
            setCalc(false);
          }}
        />
      )}
    </form>
  );
}
