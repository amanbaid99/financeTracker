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
import { Checkbox, Input, Select } from "@/components/ui/input";
import { saveGoal } from "@/lib/actions";
import { formatDate, formatINR } from "@/lib/format";
import { addMonths, lastEmiOnOrBefore } from "@/lib/dates";
import {
  asGoalType,
  GOAL_TYPES,
  goalTypeInfo,
  type GoalType,
} from "@/lib/goal-types";
import { monthYear } from "@/lib/goal-summary";
import { loanState } from "@/lib/loan";
import type { TrackedGoal } from "@/lib/tracker";
import { cn } from "@/lib/utils";

const num = (s: string) => (s.trim() === "" ? null : Number(s));

const ordinal = (d: number) =>
  d % 10 === 1 && d !== 11
    ? "st"
    : d % 10 === 2 && d !== 12
      ? "nd"
      : d % 10 === 3 && d !== 13
        ? "rd"
        : "th";

/** Interest rate with up to two decimals, e.g. 8.65. */
function RateInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Input
      id="g-rate"
      type="number"
      inputMode="decimal"
      min={0}
      max={60}
      step={0.01}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="e.g. 8.65"
      required
    />
  );
}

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
  const isLoan = type === "loan_payoff";
  const isBills = type === "bills_fund";
  // A fund: a set amount each month, no target or date.
  const isFund = type === "savings_fund";
  // Emergency funds, loans and bills funds always come first.
  const canRank =
    !!type && !isLoan && !isBills && !isFund && type !== "emergency_fund";
  const ls = goal?.loanState;

  const [name, setName] = useState(goal?.name ?? initial?.name ?? "");
  const [target, setTarget] = useState<number | null>(
    initial?.target ?? (goal && !ls ? goal.target : null),
  );
  const [calc, setCalc] = useState(false);
  const [noDate, setNoDate] = useState(
    initial?.targetDate ? false : goal ? !goal.targetDate : false,
  );
  const [date, setDate] = useState(
    initial?.targetDate ?? goal?.targetDate ?? "",
  );
  const [inflate, setInflate] = useState(
    goal ? goal.targetType !== "future" && !!goal.inflationPct : true,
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
      (["emergency_fund", "bills_fund", "loan_payoff"].includes(
        goal?.type ?? "",
      )
        ? "essential"
        : "flexible"),
    minimumMonthly: goal?.minimumMonthly ?? 0,
    expectedReturnPct: goal?.expectedReturnPct ?? null,
    completed: goal?.completed ?? false,
    emergencyReserve: goal?.emergencyReserve ?? 0,
    emergencyReserveDate: goal?.emergencyReserveDate ?? null,
    fundMonthly: goal?.fundMonthly,
  });

  const [inflation, setInflation] = useState(
    String(
      goal?.inflationPct ??
        (goal ? goalTypeInfo(goal.type).inflation || 6 : ""),
    ),
  );
  const fromStart = !!goal?.loan?.firstEmi && !goal?.loan?.confirmed;
  // "now": what's owed after the latest EMI. "start": worked out from the original loan.
  const [loanMode, setLoanMode] = useState<"now" | "start">(
    fromStart ? "start" : "now",
  );
  const [outstanding, setOutstanding] = useState<number | null>(
    ls?.balance ?? null,
  );
  // Paid back without EMIs: a credit line, money you owe someone.
  const [noEmi, setNoEmi] = useState(
    !!goal?.loan && !goal.loan.emi && !goal.loan.monthsLeft,
  );
  const [original, setOriginal] = useState<number | null>(
    fromStart ? goal!.loan!.outstanding : null,
  );
  const [emiDay, setEmiDay] = useState(String(ls?.emiDay ?? ""));
  const [firstEmi, setFirstEmi] = useState(goal?.loan?.firstEmi ?? "");
  const [tenure, setTenure] = useState(
    fromStart ? String(goal!.loan!.monthsLeft ?? "") : "",
  );
  const [emi, setEmi] = useState<number | null>(goal?.loan?.emi ?? null);
  const [rate, setRate] = useState(goal?.loan ? String(goal.loan.ratePct) : "");
  const [monthsLeft, setMonthsLeft] = useState(
    goal?.loan?.emi || fromStart ? "" : String(ls?.monthsLeft ?? ""),
  );
  const [feePct, setFeePct] = useState(
    goal?.loan?.foreclosurePct !== null &&
      goal?.loan?.foreclosurePct !== undefined
      ? String(goal.loan.foreclosurePct)
      : "",
  );
  const [feeGst, setFeeGst] = useState(goal?.loan?.foreclosureGst ?? true);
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
    loanMode,
    noEmi,
    outstanding,
    original,
    emiDay,
    firstEmi,
    tenure,
    emi,
    rate,
    monthsLeft,
    feePct,
    feeGst,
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
    setLoanMode(d.loanMode);
    setNoEmi(d.noEmi ?? false);
    setOutstanding(d.outstanding);
    setOriginal(d.original);
    setEmiDay(d.emiDay);
    setFirstEmi(d.firstEmi);
    setTenure(d.tenure);
    setEmi(d.emi);
    setRate(d.rate);
    setMonthsLeft(d.monthsLeft);
    setFeePct(d.feePct);
    setFeeGst(d.feeGst);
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
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:gap-3">
          {/* Loans aren't goals (owner, 26 Dec 2026): add them under What
              you owe, with an optional Close it by date. */}
          {GOAL_TYPES.filter((t) => t.value !== "loan_payoff").map((t) => (
            <button
              key={t.value}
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
              className="flex flex-col items-start gap-2 rounded-xl border p-3 text-left hover:border-primary hover:bg-primary-soft lg:bg-card lg:p-4"
            >
              <GoalIcon type={t.value} className="size-9" />
              <span className="text-sm font-semibold">{t.label}</span>
              <span className="text-xs text-muted-foreground">{t.blurb}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Paying off a loan? Add it under What you owe on Goals, with a date to
          close it by.
        </p>
      </div>
    );
  }

  // The loan as the server will store it, from either way of entering it.
  const fromStartMode = loanMode === "start";
  const day = fromStartMode
    ? firstEmi
      ? Number(firstEmi.slice(8, 10))
      : null
    : num(emiDay);
  const loanInput =
    isLoan && noEmi
      ? {
          outstanding: outstanding ?? 0,
          emi: null,
          ratePct: 0,
          monthsLeft: null,
          emiDay: Number(today.slice(8, 10)),
          firstEmi: null,
          foreclosurePct: null,
          foreclosureGst: false,
          noEmi: true,
        }
      : isLoan && day
        ? {
            outstanding: (fromStartMode ? original : outstanding) ?? 0,
            emi: emi || null,
            ratePct: num(rate) ?? 0,
            monthsLeft: fromStartMode ? num(tenure) : num(monthsLeft),
            emiDay: day,
            firstEmi: fromStartMode ? firstEmi || null : null,
            foreclosurePct: num(feePct),
            foreclosureGst: feeGst,
          }
        : null;
  // Live preview of the loan as details are typed in.
  const preview =
    loanInput &&
    !noEmi &&
    loanInput.outstanding &&
    num(rate) !== null &&
    (loanInput.emi || loanInput.monthsLeft)
      ? loanState(
          {
            ...loanInput,
            asOf: loanInput.firstEmi
              ? addMonths(loanInput.firstEmi, -1)
              : lastEmiOnOrBefore(today, loanInput.emiDay),
          },
          today,
        )
      : null;

  function submit() {
    setError("");
    start(async () => {
      const res = await saveGoal({
        id: goal?.id ?? null,
        type: type!,
        name,
        target: isFund
          ? 0
          : isLoan
            ? (loanInput?.outstanding ?? 0)
            : type === "emergency_fund" && planning.emergencyTargetMonths
              ? (efPerMonth ?? 0) * planning.emergencyTargetMonths
              : (target ?? 0),
        targetDate: isBills || isFund || noDate ? null : date || null,
        inflationPct:
          !isLoan &&
          !isBills &&
          !isFund &&
          !(type === "emergency_fund" && planning.emergencyTargetMonths) &&
          inflate &&
          !noDate
            ? (num(inflation) ?? 0)
            : null,
        niceToHave: canRank && planning.priorityLevel === "low",
        planningSettings: {
          ...planning,
          targetType: planning.targetType as "today" | "future",
          priorityLevel: planning.priorityLevel as "high" | "medium" | "low",
          goalCategory: planning.goalCategory as "essential" | "flexible",
        },
        loan: loanInput,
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

      {isLoan ? (
        <>
          <div
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
            role="radiogroup"
            aria-label="How you pay it back"
          >
            {(
              [
                [false, "With an EMI"],
                [true, "No EMI"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={noEmi === v}
                onClick={() => setNoEmi(v)}
                className={`rounded-md px-2 py-1.5 text-sm ${noEmi === v ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {noEmi ? (
            <Field
              label="What you owe now"
              htmlFor="g-owe"
              hint="A credit line, an overdraft, or money you owe someone. It stays as you type it: update it when it changes."
            >
              <MoneyInput
                id="g-owe"
                value={outstanding}
                onChange={setOutstanding}
                placeholder="e.g. 50,000"
                required
              />
            </Field>
          ) : (
            <>
              {loanMode === "now" ? (
                // The few things the payoff needs (owner, 26 Dec 2026: the
                // form was too much). The rest is under More details.
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 space-y-1">
                    <Field label="What you owe now" htmlFor="g-out">
                      <MoneyInput
                        id="g-out"
                        value={outstanding}
                        onChange={setOutstanding}
                        placeholder="e.g. 8,00,000"
                        required
                      />
                    </Field>
                    <button
                      type="button"
                      onClick={() => setLoanMode("start")}
                      className="press min-h-11 text-left text-xs text-muted-foreground underline underline-offset-4"
                    >
                      Don&apos;t know? Work it out from the original loan
                    </button>
                  </div>
                  <Field label="EMI" htmlFor="g-emi">
                    <MoneyInput
                      id="g-emi"
                      value={emi}
                      onChange={setEmi}
                      placeholder="e.g. 18,000"
                      required={!num(monthsLeft)}
                    />
                  </Field>
                  <Field label="EMI date" htmlFor="g-day">
                    <Select
                      id="g-day"
                      value={emiDay}
                      onChange={(e) => setEmiDay(e.target.value)}
                      required
                    >
                      <option value="">Day</option>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          {d}
                          {ordinal(d)} of the month
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label="Interest, % a year"
                    htmlFor="g-rate"
                    className="col-span-2"
                  >
                    <RateInput value={rate} onChange={setRate} />
                  </Field>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 space-y-1">
                    <Field label="Original loan amount" htmlFor="g-orig">
                      <MoneyInput
                        id="g-orig"
                        value={original}
                        onChange={setOriginal}
                        placeholder="e.g. 10,00,000"
                        required
                      />
                    </Field>
                    <button
                      type="button"
                      onClick={() => setLoanMode("now")}
                      className="press min-h-11 text-left text-xs text-muted-foreground underline underline-offset-4"
                    >
                      I know what I owe now
                    </button>
                  </div>
                  <Field label="First EMI date" htmlFor="g-first">
                    <Input
                      id="g-first"
                      type="date"
                      value={firstEmi}
                      onChange={(e) => setFirstEmi(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Interest, % a year" htmlFor="g-rate">
                    <RateInput value={rate} onChange={setRate} />
                  </Field>
                  <Field label="Tenure, months" htmlFor="g-tenure">
                    <Input
                      id="g-tenure"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={600}
                      value={tenure}
                      onChange={(e) => setTenure(e.target.value)}
                      placeholder="e.g. 60"
                    />
                  </Field>
                  <Field label="EMI (optional)" htmlFor="g-emi">
                    <MoneyInput
                      id="g-emi"
                      value={emi}
                      onChange={setEmi}
                      placeholder="Worked out"
                    />
                  </Field>
                </div>
              )}
              <details
                className="rounded-2xl bg-muted/60 px-3"
                open={!!num(feePct) || (!emi && !!num(monthsLeft))}
              >
                <summary className="press min-h-11 cursor-pointer py-3 text-sm font-medium">
                  More details (optional)
                </summary>
                <div className="space-y-3 pb-3">
                  {loanMode === "now" && (
                    <Field
                      label="EMIs left"
                      htmlFor="g-months"
                      hint="Instead of the EMI, if you don't know it."
                    >
                      <Input
                        id="g-months"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={600}
                        value={monthsLeft}
                        onChange={(e) => setMonthsLeft(e.target.value)}
                      />
                    </Field>
                  )}
                  <Field
                    label="Foreclosure charge, % of amount owed"
                    htmlFor="g-fee"
                    hint="What your lender charges to close early. Floating-rate home loans usually have none."
                  >
                    <Input
                      id="g-fee"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={20}
                      step={0.01}
                      value={feePct}
                      onChange={(e) => setFeePct(e.target.value)}
                      placeholder="e.g. 4"
                    />
                  </Field>
                  {num(feePct) ? (
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={feeGst}
                        onChange={(e) => setFeeGst(e.target.checked)}
                      />
                      Plus 18% GST on the charge
                    </label>
                  ) : null}
                </div>
              </details>
              {preview && (
                <div
                  className="space-y-1 rounded-lg bg-muted p-3 text-sm"
                  role="status"
                >
                  {preview.monthsLeft === null ? (
                    <p className="text-danger">
                      This EMI doesn&apos;t cover the interest, so the loan
                      never closes.
                    </p>
                  ) : (
                    <>
                      {loanMode === "start" && (
                        <p>
                          {preview.emisPaid} EMIs paid so far. Owed today:{" "}
                          <span className="font-medium">
                            {formatINR(preview.balance)}
                          </span>
                          .
                        </p>
                      )}
                      {preview.nextEmi && (
                        <p className="text-muted-foreground">
                          Next EMI on {formatDate(preview.nextEmi)}.
                        </p>
                      )}
                      <p>
                        This month&apos;s EMI of {formatINR(preview.emi)}:{" "}
                        <span className="font-medium">
                          {formatINR(preview.interestThisMonth)} interest
                        </span>
                        ,{" "}
                        <span className="font-medium">
                          {formatINR(preview.principalThisMonth)} principal
                        </span>
                        .
                      </p>
                      <p className="text-muted-foreground">
                        Closes on its own in {monthYear(preview.endDate)} (
                        {preview.monthsLeft} EMIs), with{" "}
                        {formatINR(preview.interestLeft)} interest still to pay.
                      </p>
                      {preview.feeToday > 0 && (
                        <p className="text-muted-foreground">
                          Closing today would cost{" "}
                          {formatINR(preview.balance + preview.feeToday)},
                          including {formatINR(preview.feeToday)} in foreclosure
                          charges.
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </>
      ) : isFund ? (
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
        <div className="space-y-3">
          <Field
            label="Months of fixed costs"
            htmlFor="g-ef-months"
            hint="Your Budget's fixed costs and EMIs a month, times this. Leave it blank to type an amount instead."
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
          ) : (
            <Field
              label="How much do you need?"
              htmlFor="g-target"
              hint={
                type === "emergency_fund"
                  ? "Usually 6 months of your expenses."
                  : undefined
              }
            >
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
                <Calculator className="size-4" aria-hidden /> Not sure? Work it
                out
              </button>
            </Field>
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

      {!isBills && !isFund && (
        <div className="space-y-2">
          <Field label={isLoan ? "Close it by" : "By when?"} htmlFor="g-date">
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
            {isLoan
              ? "No date: tell me when I can close it"
              : "No fixed date: tell me when I'll get there"}
          </label>
        </div>
      )}

      {!isLoan &&
        !isBills &&
        !isFund &&
        !noDate &&
        !(type === "emergency_fund" && planning.emergencyTargetMonths) && (
          <div className="space-y-2">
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
