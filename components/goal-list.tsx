"use client";

import { ChevronDown, Plus, Wallet } from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { EditGoalButton } from "@/components/goal-actions";
import { GoalIcon } from "@/components/goal-icon";
import {
  InvestmentSheet,
  investmentSub,
  investmentTitle,
} from "@/components/investment-sheet";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { setGoalHoldings } from "@/lib/actions";
import type { GoalBudget } from "@/lib/budget-goals";
import { spreadSuggestion, suggestText } from "@/lib/locked-sip";
import { saveGoalBudget } from "@/lib/simple-budget-actions";
import { formatDate, formatINR, formatINRCompact, pct } from "@/lib/format";
import { goalAim, isReached } from "@/lib/goal-aim";
import { goalHoldings, type GoalHoldingGroup } from "@/lib/goal-holdings";
import { reachEstimate } from "@/lib/goal-reach";
import { orderGoals } from "@/lib/goal-order";
import { monthYear, type Tone } from "@/lib/goal-summary";
import type { Investment, Link, TrackedGoal } from "@/lib/tracker";
import { cn, EDITABLE } from "@/lib/utils";

function when(g: TrackedGoal): string {
  if (g.billsFund) {
    const next = g.billsFund.upcoming[0];
    return next
      ? `Next: ${next.name}, ${formatDate(next.date).replace(/ \d{4}$/, "")}`
      : "";
  }
  return g.targetDate ? `By ${monthYear(g.targetDate)}` : "No fixed date";
}

const percentText = (p: number) =>
  p > 0 && p < 0.0001 ? "<0.01%" : pct(p, p > 0 && p < 0.01 ? 2 : 0);

const REACH: Record<Tone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  muted: "text-muted-foreground",
};

/** Saved share of what a goal aims for. */
function savedShare(g: TrackedGoal): number {
  const aim = goalAim(g);
  return aim > 0 ? Math.min(1, g.current / aim) : 1;
}

/** The money line under a row's bar. */
function moneyLine(g: TrackedGoal): string {
  // A fund has no target: what's in it and what goes in each month.
  if (g.type === "savings_fund")
    return [
      `${formatINRCompact(g.current)} saved`,
      g.fundMonthly ? `${formatINRCompact(g.fundMonthly)} a month` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  return [
    `${formatINRCompact(g.current)} of ${formatINRCompact(goalAim(g))}`,
    when(g),
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Pick the holdings that pay for a goal. Each goes wholly to it. Only
 * holdings on no other goal are listed (owner, 14 Dec 2026).
 */
function ChooseSheet({
  goal,
  goals,
  investments,
  links,
  onClose,
}: {
  goal: TrackedGoal;
  goals: TrackedGoal[];
  investments: Investment[];
  links: Link[];
  onClose: () => void;
}) {
  const router = useRouter();
  const yours = new Set(
    goals.filter((g) => g.linkedBy === "you").map((g) => g.id),
  );
  // Holdings you've already given to a goal, and which one.
  const owner = new Map(
    links
      .filter((l) => yours.has(l.goalId))
      .map((l) => [l.investmentId, l.goalId]),
  );
  // Start from what's on the goal now, picked by you or by the app.
  const [picked, setPicked] = useState<Set<string>>(
    () =>
      new Set(
        goal.linkedBy === "you"
          ? [...owner].filter(([, gid]) => gid === goal.id).map(([iid]) => iid)
          : goal.lines
              .map((l) => l.investment.id)
              .filter((id) => !owner.has(id)),
      ),
  );
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const save = (ids: string[]) =>
    start(async () => {
      setError("");
      try {
        const res = await setGoalHoldings({ goalId: goal.id, holdingIds: ids });
        if (!res.ok) return setError(res.error ?? "Could not save. Try again.");
        router.refresh();
        onClose();
      } catch {
        setError("Could not save. Check your connection and try again.");
      }
    });
  const free = (id: string) => {
    const gid = owner.get(id);
    return !gid || gid === goal.id;
  };
  const sorted = investments
    .filter((i) => free(i.id))
    .sort((a, b) => b.value - a.value);
  const hidden = investments.length - sorted.length;
  return (
    <Sheet title={`Money for ${goal.name}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Tick what pays for this goal. Each one goes wholly to it, and the app
          won&apos;t move it.
          {goal.linkedBy === "auto" &&
            " Ticked: what the app picked for now. Save to keep them."}
          {hidden > 0 &&
            ` ${hidden} already on other ${hidden === 1 ? "goal is" : "goals are"} not shown.`}
        </p>
        {sorted.length === 0 && (
          <p className="rounded-2xl bg-muted/60 p-3 text-sm text-muted-foreground">
            Everything you hold is on another goal. Add an investment under What
            you own first.
          </p>
        )}
        <ul className="divide-y rounded-2xl border px-3 empty:hidden">
          {sorted.map((i) => {
            const on = picked.has(i.id);
            return (
              <li key={i.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2.5">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-[var(--primary)]"
                    checked={on}
                    onChange={() =>
                      setPicked((s) => {
                        const n = new Set(s);
                        if (n.has(i.id)) n.delete(i.id);
                        else n.add(i.id);
                        return n;
                      })
                    }
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {investmentTitle(i)}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {investmentSub(i)}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-sm">
                    {formatINR(i.value)}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft p-2 text-sm text-danger"
          >
            {error}
          </p>
        )}
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={() => save([...picked])}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </Sheet>
  );
}

/**
 * An open goal's figures in one row: Saved, Needs a month and Your SIPs
 * (Needs a month in amber when your SIPs fall short). A fund shows what's
 * in it and what goes in a month; a reached goal just what's saved.
 */
function Figures({
  goal: g,
  need,
  locked,
}: {
  goal: TrackedGoal;
  need: GoalHoldingGroup | null | undefined;
  /** Your locked SIP from Budget, when there's a budget. */
  locked?: number;
}) {
  const items: { label: string; value: number; tone?: string }[] = [
    {
      label: "Saved",
      value: g.current,
    },
  ];
  if (g.type === "savings_fund" && g.fundMonthly)
    items.push({ label: "A month", value: g.fundMonthly });
  const shows = need && need.required !== null;
  if (shows) {
    const short = need.required! > need.ownMonthly;
    items.push(
      locked !== undefined
        ? // Locked SIPs: what it needs now is a guide, not an alarm.
          { label: "Needs now", value: need.required! }
        : {
            label: "Needs a month",
            value: need.required!,
            tone: short ? "text-warning" : "text-success",
          },
      locked !== undefined
        ? { label: "Your SIP", value: locked }
        : { label: "Your SIPs", value: need.ownMonthly },
    );
  }
  return (
    <dl
      role="group"
      aria-label={`${g.name} figures`}
      className="grid grid-cols-3 gap-2 rounded-2xl bg-muted/60 p-3"
    >
      {items.map((f) => (
        <div key={f.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{f.label}</dt>
          <dd
            className={cn("tabular truncate text-base font-semibold", f.tone)}
          >
            {formatINR(f.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * What Budget puts on this goal a month, set from Goals (owner, 28 Dec
 * 2026). It's the same amount as the goal's row in Budget's Save and invest.
 */
function BudgetRow({
  goal: g,
  budget,
  onEdit,
}: {
  goal: TrackedGoal;
  budget: GoalBudget | null | undefined;
  onEdit: () => void;
}) {
  if (budget === undefined) return null;
  if (budget === null)
    return (
      <p className="text-xs text-muted-foreground">
        Add your salary on{" "}
        <NextLink href="/goals/budget" className="font-medium underline">
          Budget
        </NextLink>{" "}
        to set an SIP here.
      </p>
    );
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border px-3 py-1">
      <span className="min-w-0">
        <span className="block text-sm font-medium">Your SIP</span>
        {budget.status && (
          <span className="tabular block text-xs">
            <span className={cn("font-medium", REACH[budget.status.tone])}>
              {budget.status.text}
            </span>
            {suggestText(budget.status) && (
              <span className="text-muted-foreground">
                {" "}
                · {suggestText(budget.status)}
              </span>
            )}
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Set the SIP for ${g.name}`}
        className={cn(
          "press tabular min-h-11 shrink-0 text-sm font-semibold",
          EDITABLE,
        )}
      >
        {formatINR(budget.amount)}
      </button>
    </div>
  );
}

function GoalBudgetSheet({
  goal: g,
  budget,
  required,
  onClose,
}: {
  goal: TrackedGoal;
  budget: GoalBudget;
  required: number | null;
  onClose: () => void;
}) {
  const [values, setValues] = useState<(number | null)[]>(() =>
    budget.leaves.map((l) => l.amount),
  );
  const { pending, run, errorText } = useRun(onClose);
  const total = values.reduce<number>((s, n) => s + (n ?? 0), 0);
  const room = Math.max(0, budget.save - budget.pinnedElsewhere);
  const single = budget.leaves.length === 1;
  return (
    <Sheet title={g.name} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveGoalBudget({
              goalId: g.id,
              leaves: budget.leaves.map((l, i) => ({
                holdingId: l.holdingId,
                name: l.name,
                amount: values[i] ?? 0,
              })),
            }),
          );
        }}
      >
        <p className="text-sm text-muted-foreground">
          Your SIP for this goal, the same on Budget. It stays the same until
          you change it, even when markets move or you import a statement.
        </p>
        {budget.status && (
          <p className="tabular text-sm">
            <span className={cn("font-medium", REACH[budget.status.tone])}>
              {budget.status.text}
            </span>
            {required !== null && required > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · needs {formatINR(required)} a month now
              </span>
            )}
          </p>
        )}
        {required !== null && required > 0 && required !== total && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 w-full"
            onClick={() =>
              setValues(spreadSuggestion(required, budget.leaves.length))
            }
          >
            Use {formatINR(required)} a month
          </Button>
        )}
        {budget.leaves.map((l, i) => (
          <Field
            key={l.holdingId ?? "goal"}
            label={single ? "Amount a month" : l.name}
            htmlFor={`gb-${i}`}
          >
            <MoneyInput
              id={`gb-${i}`}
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
        <p
          className={cn(
            "tabular text-xs",
            total > room ? "text-warning" : "text-muted-foreground",
          )}
        >
          {total > room
            ? `That's more than the ${formatINR(room)} left in Save and invest. Budget will show it as over, so raise Save and invest there too.`
            : `${formatINR(room)} of Save and invest is left for this goal.`}
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}

/** Goals as rows that open in place. */
export function GoalList({
  goals,
  investments,
  links,
  today,
  initialOpen,
  budgets,
}: {
  goals: TrackedGoal[];
  investments: Investment[];
  links: Link[];
  today: string;
  initialOpen: string | null;
  /** What Budget puts on each goal; null with no budget yet. */
  budgets: Record<string, GoalBudget> | null;
}) {
  const [open, setOpen] = useState<string | null>(initialOpen);
  // A link to /goals?open=... from this page keeps this list mounted, so
  // open the new goal when the param changes.
  const [lastInitial, setLastInitial] = useState(initialOpen);
  if (initialOpen !== lastInitial) {
    setLastInitial(initialOpen);
    setOpen(initialOpen);
  }
  const [choosing, setChoosing] = useState<TrackedGoal | null>(null);
  const closeChoose = useCallback(() => setChoosing(null), []);
  const [editing, setEditing] = useState<{
    goal: TrackedGoal;
    investment: Investment;
    percent: number;
  } | null>(null);
  const closeEdit = useCallback(() => setEditing(null), []);
  const [budgeting, setBudgeting] = useState<TrackedGoal | null>(null);
  const closeBudget = useCallback(() => setBudgeting(null), []);
  // Required a month beside your own SIPs, the same numbers as Budget.
  const needs = new Map(
    goalHoldings(goals, investments, today).groups.map((g) => [g.goal.id, g]),
  );
  const ordered = orderGoals(goals, today);
  const saving = ordered.filter((g) => !isReached(g));
  const reachedGoals = ordered.filter((g) => isReached(g));
  const [showReached, setShowReached] = useState(
    () => !!initialOpen && reachedGoals.some((g) => g.id === initialOpen),
  );

  const row = (g: TrackedGoal) => {
    const isOpen = open === g.id;
    const panelId = `goal-${g.id}`;
    const share = g.type === "savings_fund" ? null : savedShare(g);
    const reached = isReached(g);
    const reach = reachEstimate(g, today);
    // One short line on the closed card (owner, 24 Dec 2026): short or on
    // track by Required a month, the full working when opened.
    const need = !reached && g.type !== "savings_fund" ? needs.get(g.id) : null;
    const gap =
      need && need.required !== null ? need.required - need.ownMonthly : null;
    // With a budget, the locked SIP decides (owner, 29 Dec 2026): steady,
    // not moved by every market change.
    const locked = !reached ? budgets?.[g.id]?.status : null;
    const status = locked
      ? { text: locked.text, tone: locked.tone }
      : gap === null
        ? reach
        : gap > 0
          ? {
              text: `${formatINR(gap)} a month short`,
              tone: "warning" as const,
            }
          : { text: "On track", tone: "success" as const };
    return (
      <li key={g.id} className={cn(isOpen && "bg-muted/40")}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setOpen(isOpen ? null : g.id)}
          className="press flex w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <GoalIcon type={g.type} tinted />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 break-words text-sm font-semibold leading-snug">
                {g.name}
              </span>
              {share !== null && (
                <span
                  className={cn(
                    "tabular shrink-0 text-sm font-semibold",
                    reached ? "text-success" : "text-muted-foreground",
                  )}
                >
                  {percentText(share)}
                </span>
              )}
            </div>
            {share !== null && (
              <Progress
                className="h-1.5"
                value={share * 100}
                tone={reached ? "success" : "neutral"}
                label={`${g.name} progress`}
              />
            )}
            <p className="tabular text-xs text-muted-foreground">
              {moneyLine(g)}
            </p>
            {status && (
              <p
                className={cn(
                  "tabular text-xs font-medium",
                  REACH[status.tone],
                )}
              >
                {status.text}
              </p>
            )}
          </div>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              isOpen && "rotate-180",
            )}
            aria-hidden
          />
        </button>

        {isOpen && (
          <div
            id={panelId}
            className="expand-in space-y-3 border-t px-4 pb-3 pt-3"
          >
            {g.type === "retirement" && g.retirementSpending && (
              <p className="text-xs text-muted-foreground">
                Plans for {formatINR(g.retirementSpending.monthlyToday)}/month
                in today&apos;s buying power for {g.retirementSpending.years}{" "}
                years.
              </p>
            )}
            {/* The figures in one row (owner, 25 Dec 2026): what's saved,
                what it needs a month and your SIPs. The short line on the
                closed row already says how far off it is. */}
            <Figures goal={g} need={need} locked={budgets?.[g.id]?.amount} />
            {!reached && (
              <BudgetRow
                goal={g}
                budget={budgets ? budgets[g.id] : null}
                onEdit={() => setBudgeting(g)}
              />
            )}
            {need && need.required === null && (
              <p className="text-xs text-muted-foreground">
                Add a date to this goal to see what it needs a month.
              </p>
            )}
            {gap !== null && reach && (
              <p className="tabular text-xs text-muted-foreground">
                {reach.text}
              </p>
            )}
            <section className="space-y-1" aria-label={`${g.name} money`}>
              <div className="pt-1">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {g.linkedBy === "you"
                    ? "Paid from"
                    : g.lines.length
                      ? "Paid from, the app's pick"
                      : "No money linked"}
                </h3>
              </div>
              {g.lines.length > 0 && (
                <ul className="divide-y">
                  {g.lines.map((l) => (
                    <li key={l.investment.id}>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            goal: g,
                            investment: l.investment,
                            percent: Math.round(l.percent * 100) / 100,
                          })
                        }
                        aria-label={`Edit ${investmentTitle(l.investment)} in ${g.name}`}
                        className="press -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {investmentTitle(l.investment)}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {investmentSub(l.investment)}
                            {l.percent < 99.5
                              ? ` · ${Math.max(1, Math.round(l.percent))}% of it`
                              : ""}
                          </span>
                        </span>
                        <span className="tabular shrink-0 text-sm">
                          {formatINR(l.value)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {g.billsFund && g.billsFund.upcoming.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Upcoming payments</h3>
                <ul className="divide-y">
                  {g.billsFund.upcoming.slice(0, 3).map((bill, index) => (
                    <li
                      key={`${bill.date}-${index}`}
                      className="flex justify-between gap-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="break-words">{bill.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(bill.date)}
                        </p>
                      </div>
                      <span className="tabular shrink-0">
                        {formatINR(bill.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {/* Both actions side by side at the bottom. */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11"
                aria-label={`Change what pays for ${g.name}`}
                onClick={() => setChoosing(g)}
              >
                <Wallet /> Change money
              </Button>
              <EditGoalButton goal={g} today={today} className="min-h-11" />
            </div>
          </div>
        )}
      </li>
    );
  };

  const group = (
    id: string,
    title: string,
    note: React.ReactNode,
    items: TrackedGoal[],
  ) => (
    <section aria-labelledby={id} className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 id={id} className="text-lg font-bold tracking-tight">
          {title}
        </h2>
        {note}
      </div>
      <ul className="surface-card divide-y overflow-hidden rounded-3xl border border-border/60 bg-card">
        {items.map(row)}
      </ul>
    </section>
  );

  return (
    <div className="space-y-5">
      {saving.length > 0 &&
        group(
          "goals-saving-h",
          "Goals",
          <NextLink
            href="/goals/new"
            aria-label="Add a goal"
            className={buttonVariants({
              variant: "ghost",
              size: "sm",
              className: "min-h-11",
            })}
          >
            <Plus className="size-4" aria-hidden />
            Add
          </NextLink>,
          saving,
        )}
      {reachedGoals.length > 0 && (
        <section aria-labelledby="goals-reached-h" className="space-y-2">
          <h2 id="goals-reached-h" className="text-lg font-bold tracking-tight">
            <button
              type="button"
              aria-expanded={showReached}
              aria-controls="goals-reached-list"
              onClick={() => setShowReached((v) => !v)}
              className="press flex min-h-11 w-full items-center justify-between gap-2 px-1 text-left"
            >
              <span>
                Reached{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  {reachedGoals.length}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform",
                  showReached && "rotate-180",
                )}
                aria-hidden
              />
            </button>
          </h2>
          {showReached && (
            <ul
              id="goals-reached-list"
              className="surface-card divide-y overflow-hidden rounded-3xl border border-border/60 bg-card"
            >
              {reachedGoals.map(row)}
            </ul>
          )}
        </section>
      )}
      {editing && (
        <InvestmentSheet
          goalId={editing.goal.id}
          goalName={editing.goal.name}
          linkedIds={links
            .filter((l) => l.goalId === editing.goal.id)
            .map((l) => l.investmentId)}
          investment={editing.investment}
          percent={editing.percent}
          investments={investments}
          links={links}
          onClose={closeEdit}
          fromPlan={false}
        />
      )}
      {budgeting && budgets?.[budgeting.id] && (
        <GoalBudgetSheet
          goal={budgeting}
          budget={budgets[budgeting.id]}
          required={needs.get(budgeting.id)?.required ?? null}
          onClose={closeBudget}
        />
      )}
      {choosing && (
        <ChooseSheet
          goal={choosing}
          goals={goals}
          investments={investments}
          links={links}
          onClose={closeChoose}
        />
      )}
    </div>
  );
}
