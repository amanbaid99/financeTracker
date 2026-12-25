"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { EditGoalButton } from "@/components/goal-actions";
import { RequiredLine } from "@/components/goal-holdings";
import {
  InvestmentSheet,
  investmentSub,
  investmentTitle,
} from "@/components/investment-sheet";
import { Sheet } from "@/components/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { setGoalHoldings } from "@/lib/actions";
import { formatDate, formatINR, formatINRCompact, pct } from "@/lib/format";
import { goalAim, isReached } from "@/lib/goal-aim";
import { goalHoldings } from "@/lib/goal-holdings";
import { groupGoals } from "@/lib/goal-groups";
import { reachEstimate } from "@/lib/goal-reach";
import { orderGoals } from "@/lib/goal-order";
import { monthYear, type Tone } from "@/lib/goal-summary";
import type { Investment, Link, TrackedGoal } from "@/lib/tracker";
import { cn } from "@/lib/utils";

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

/**
 * Share of a loan repaid: against the amount borrowed when it's known, else
 * from logged payments (what's left plus what's paid), like What you owe.
 */
function loanRepaid(g: TrackedGoal, logged: number): number | null {
  const principal = g.loan?.principal ?? null;
  if (!principal || principal <= 0) {
    if (logged <= 0) return null;
    const left = Math.max(0, g.loanState!.balance);
    return logged / (left + logged);
  }
  return (
    Math.max(0, Math.min(principal, principal - g.loanState!.balance)) /
    principal
  );
}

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
  if (g.loanState) {
    const principal = g.loan?.principal ?? null;
    const left = Math.max(0, g.loanState.balance);
    const parts =
      principal && principal > 0
        ? [
            `${formatINRCompact(Math.max(0, principal - left))} paid off`,
            `${formatINRCompact(left)} left`,
          ]
        : [`${formatINRCompact(left)} left to repay`];
    if (g.loanState.endDate)
      parts.push(`ends ${monthYear(g.loanState.endDate)}`);
    return parts.join(" · ");
  }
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

/** A small ring that fills as the goal fills, ticked once reached. */
function ProgressRing({
  share,
  reached,
  colour,
}: {
  share: number | null;
  reached: boolean;
  colour: string;
}) {
  if (reached)
    return (
      <span
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-card"
        aria-hidden
      >
        <Check className="size-4" strokeWidth={3} />
      </span>
    );
  const r = 12;
  const c = 2 * Math.PI * r;
  const v = share === null ? 0 : Math.max(0, Math.min(1, share));
  return (
    <svg viewBox="0 0 28 28" className="size-7 shrink-0 -rotate-90" aria-hidden>
      <circle
        cx="14"
        cy="14"
        r={r}
        fill="none"
        strokeWidth="2.5"
        className="stroke-muted-foreground/45"
      />
      {v > 0 && (
        <circle
          cx="14"
          cy="14"
          r={r}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          stroke={colour}
          strokeDasharray={`${Math.max(1.5, v * c)} ${c}`}
        />
      )}
    </svg>
  );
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

/** Goals and loans as rows that open in place. */
export function GoalList({
  goals,
  investments,
  links,
  today,
  initialOpen,
  repayments = [],
}: {
  goals: TrackedGoal[];
  investments: Investment[];
  links: Link[];
  today: string;
  initialOpen: string | null;
  /** Payments logged on loans with no EMI, for their repaid bar. */
  repayments?: { loanId: string; amount: number }[];
}) {
  const [open, setOpen] = useState<string | null>(initialOpen);
  // A link to /goals?open=... from this page (View payoff goal) keeps this
  // list mounted, so open the new goal when the param changes.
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
  // Required a month beside your own SIPs, the same numbers as Budget.
  const needs = new Map(
    goalHoldings(goals, investments, today).groups.map((g) => [g.goal.id, g]),
  );
  const ordered = orderGoals(goals, today);
  const saving = ordered.filter((g) => !g.loanState && !isReached(g));
  const reachedGoals = ordered.filter((g) => !g.loanState && isReached(g));
  // Loans live in What you owe (owner, 19 Dec 2026). A payoff goal shows
  // here only when opened by link (?open=) or just created.
  const loans = ordered.filter((g) => g.loanState && g.id === initialOpen);
  const [showReached, setShowReached] = useState(
    () => !!initialOpen && reachedGoals.some((g) => g.id === initialOpen),
  );

  const row = (g: TrackedGoal, colour: string) => {
    const isOpen = open === g.id;
    const panelId = `goal-${g.id}`;
    const share = g.loanState
      ? loanRepaid(
          g,
          repayments
            .filter((r) => r.loanId === g.loanId)
            .reduce((s, r) => s + r.amount, 0),
        )
      : g.type === "savings_fund"
        ? null
        : savedShare(g);
    const reached = !g.loanState && isReached(g);
    const reach = reachEstimate(g, today);
    // One short line on the closed card (owner, 24 Dec 2026): short or on
    // track by Required a month, the full working when opened.
    const need = !reached && g.type !== "savings_fund" ? needs.get(g.id) : null;
    const gap =
      need && need.required !== null && !(g.loanState && g.emisCloseFirst)
        ? need.required - need.ownMonthly
        : null;
    const status =
      gap === null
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
          className="press flex w-full items-center gap-4 px-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ProgressRing share={share} reached={reached} colour={colour} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 break-words text-base font-medium leading-snug">
                {g.name}
              </span>
              {share !== null && (
                <span
                  className={cn(
                    "tabular shrink-0 text-sm font-medium",
                    reached ? "text-success" : "text-muted-foreground",
                  )}
                >
                  {percentText(share)}
                  {g.loanState && <span className="sr-only"> repaid</span>}
                </span>
              )}
            </div>
            {share !== null && (
              <span
                role="progressbar"
                aria-valuenow={Math.round(Math.min(1, share) * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${g.name} ${g.loanState ? "repaid" : "progress"}`}
                className="sr-only"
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
            {g.loanState && g.current > 0 && (
              <p className="tabular text-xs text-muted-foreground">
                {formatINRCompact(g.current)} saved to close it early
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
            className="expand-in space-y-3 border-t border-border/60 px-5 pb-3 pt-3"
          >
            {g.loanState && g.targetDate && (
              <p className="text-xs text-muted-foreground">
                You plan to close it by {monthYear(g.targetDate)}.
              </p>
            )}
            {g.type === "retirement" && g.retirementSpending && (
              <p className="text-xs text-muted-foreground">
                Plans for {formatINR(g.retirementSpending.monthlyToday)}/month
                in today&apos;s buying power for {g.retirementSpending.years}{" "}
                years.
              </p>
            )}
            {!reached && g.type !== "savings_fund" && needs.get(g.id) && (
              <RequiredLine group={needs.get(g.id)!} />
            )}
            {gap !== null && reach && (
              <p className="tabular text-xs text-muted-foreground">
                {reach.text}
              </p>
            )}
            <section className="space-y-1" aria-label={`${g.name} money`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">
                  {g.loanState
                    ? g.lines.length
                      ? "Saved to close it early"
                      : "Nothing saved to close it early"
                    : g.linkedBy === "you"
                      ? "Paid from"
                      : g.lines.length
                        ? "Paid from, the app's pick"
                        : "No money linked"}
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-mr-2 min-h-11 text-primary"
                  aria-label={`Change what pays for ${g.name}`}
                  onClick={() => setChoosing(g)}
                >
                  Change
                </Button>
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
            <div className="flex justify-end border-t pt-3">
              <EditGoalButton goal={g} today={today} />
            </div>
          </div>
        )}
      </li>
    );
  };

  /** One card: a dot, the name and count, its goals, then Add goal. */
  const card = (
    id: string,
    title: string,
    colour: string,
    items: TrackedGoal[],
  ) => (
    <section
      key={id}
      aria-labelledby={id}
      className="surface-card overflow-hidden rounded-3xl border border-border/60 bg-card"
    >
      <h3
        id={id}
        className="flex items-center gap-2.5 px-5 pb-1 pt-5 text-lg font-bold tracking-tight"
      >
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ background: colour }}
          aria-hidden
        />
        {title}
        <span className="tabular text-sm font-normal text-muted-foreground">
          {items.length}
        </span>
      </h3>
      <ul className="divide-y divide-border/60">
        {items.map((g) => row(g, colour))}
      </ul>
      <NextLink
        href="/goals/new"
        className="press flex min-h-12 items-center gap-3 px-5 pb-4 pt-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Plus className="size-4" aria-hidden />
        Add goal
      </NextLink>
    </section>
  );

  return (
    <div className="space-y-5">
      {saving.length > 0 && (
        <section aria-labelledby="goals-saving-h" className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2
              id="goals-saving-h"
              className="text-lg font-bold tracking-tight"
            >
              Goals
            </h2>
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
            </NextLink>
          </div>
          {/* Grouped on their own by goal type (owner, 25 Dec 2026). */}
          {groupGoals(saving).map((grp) =>
            card(`goals-group-${grp.id}`, grp.label, grp.colour, grp.goals),
          )}
        </section>
      )}
      {loans.length > 0 && (
        <section aria-labelledby="goals-loans-h" className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 id="goals-loans-h" className="text-lg font-bold tracking-tight">
              Payoff goal
            </h2>
            <span className="text-xs text-muted-foreground">
              What&apos;s left to repay
            </span>
          </div>
          <ul className="surface-card divide-y divide-border/60 overflow-hidden rounded-3xl border border-border/60 bg-card">
            {loans.map((g) => row(g, "var(--series-2)"))}
          </ul>
        </section>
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
              className="surface-card divide-y divide-border/60 overflow-hidden rounded-3xl border border-border/60 bg-card"
            >
              {reachedGoals.map((g) => row(g, "var(--success)"))}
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
