"use client";

import { Check, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { DeleteGoalButton, EditGoalButton } from "@/components/goal-actions";
import { GoalIcon } from "@/components/goal-icon";
import { investmentSub, investmentTitle } from "@/components/investment-sheet";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { setGoalHoldings } from "@/lib/actions";
import { formatDate, formatINR, formatINRCompact, pct } from "@/lib/format";
import { orderGoals } from "@/lib/goal-order";
import { monthYear } from "@/lib/goal-summary";
import type { Investment, Link, TrackedGoal } from "@/lib/tracker";
import { cn } from "@/lib/utils";

/** What a goal is aiming for, in today's money (a bills fund: what it should hold now). */
export function goalAim(g: TrackedGoal): number {
  return g.billsFund ? Math.max(0, Math.round(g.billsFund.needsToday)) : g.target;
}

const isReached = (g: TrackedGoal) => {
  const aim = goalAim(g);
  return !!g.completed || (aim > 0 && g.current >= aim);
};

function when(g: TrackedGoal): string {
  if (g.billsFund) {
    const next = g.billsFund.upcoming[0];
    return next ? `Next: ${next.name}, ${formatDate(next.date).replace(/ \d{4}$/, "")}` : "";
  }
  return g.targetDate ? `By ${monthYear(g.targetDate)}` : "No fixed date";
}

const percentText = (p: number) =>
  p > 0 && p < 0.0001 ? "<0.01%" : pct(p, p > 0 && p < 0.01 ? 2 : 0);

/** A loan: what's repaid so far and what's left. */
function LoanRepaid({ g }: { g: TrackedGoal }) {
  const st = g.loanState!;
  const principal = g.loan?.principal ?? null;
  const repaid =
    principal && principal > 0 ? Math.max(0, Math.min(principal, principal - st.balance)) : null;
  return (
    <>
      {repaid !== null && principal ? (
        <Progress className="h-1.5" value={(repaid / principal) * 100} tone="neutral" label={`${g.name} repaid`} />
      ) : null}
      <p className="tabular flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        {repaid !== null && (
          <span>
            {formatINRCompact(repaid)}
            <span className="text-muted-foreground"> paid off</span>
          </span>
        )}
        <span>
          {formatINRCompact(Math.max(0, st.balance))}
          <span className="text-muted-foreground">{repaid !== null ? " left" : " left to repay"}</span>
        </span>
      </p>
    </>
  );
}

/** Saved of target, a bar and the %. */
function Saved({ g }: { g: TrackedGoal }) {
  const aim = goalAim(g);
  const progress = aim > 0 ? Math.min(1, g.current / aim) : 1;
  return (
    <>
      <Progress className="h-1.5" value={progress * 100} tone={isReached(g) ? "success" : "neutral"} label={`${g.name} progress`} />
      <p className="tabular flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <span>
          {formatINRCompact(g.current)}
          <span className="text-muted-foreground"> of {formatINRCompact(aim)}</span>
        </span>
        <span className="text-xs text-muted-foreground">{percentText(progress)}</span>
      </p>
    </>
  );
}

/** Pick the holdings that pay for a goal. Each goes wholly to it. */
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
  const yours = new Set(goals.filter((g) => g.linkedBy === "you").map((g) => g.id));
  // Holdings you've already given to a goal, and which one.
  const owner = new Map(
    links.filter((l) => yours.has(l.goalId)).map((l) => [l.investmentId, l.goalId]),
  );
  const names = new Map(goals.map((g) => [g.id, g.name]));
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set([...owner].filter(([, gid]) => gid === goal.id).map(([iid]) => iid)),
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
  const sorted = [...investments].sort((a, b) => b.value - a.value);
  return (
    <Sheet title={`Money for ${goal.name}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Tick what pays for this goal. Each one goes wholly to it, and the app
          won&apos;t move it.
        </p>
        <ul className="divide-y rounded-2xl border px-3">
          {sorted.map((i) => {
            const on = picked.has(i.id);
            const other = owner.get(i.id);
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
                    <span className="block truncate text-sm font-medium">{investmentTitle(i)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {investmentSub(i)}
                      {other && other !== goal.id
                        ? on
                          ? ` · moves from ${names.get(other)}`
                          : ` · on ${names.get(other)}`
                        : ""}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-sm">{formatINR(i.value)}</span>
                </label>
              </li>
            );
          })}
        </ul>
        {error && (
          <p role="alert" className="rounded-lg bg-danger-soft p-2 text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="button" className="min-h-11 w-full" disabled={pending} onClick={() => save([...picked])}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {goal.linkedBy === "you" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() => save([])}
          >
            Let the app pick instead
          </Button>
        )}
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
}: {
  goals: TrackedGoal[];
  investments: Investment[];
  links: Link[];
  today: string;
  initialOpen: string | null;
}) {
  const [open, setOpen] = useState<string | null>(initialOpen);
  const [choosing, setChoosing] = useState<TrackedGoal | null>(null);
  const closeChoose = useCallback(() => setChoosing(null), []);
  const ordered = orderGoals(goals, today);
  const saving = [
    ...ordered.filter((g) => !g.loanState && !isReached(g)),
    ...ordered.filter((g) => !g.loanState && isReached(g)),
  ];
  const loans = ordered.filter((g) => g.loanState);

  const row = (g: TrackedGoal) => {
    const isOpen = open === g.id;
    const panelId = `goal-${g.id}`;
    const reached = !g.loanState && isReached(g);
    const sub = g.loanState
      ? [g.loanState.endDate && `Ends ${monthYear(g.loanState.endDate)}`, g.targetDate && `close by ${monthYear(g.targetDate)}`]
          .filter(Boolean)
          .join(" · ")
      : when(g);
    return (
      <li key={g.id} className={cn("overflow-hidden rounded-2xl border border-border/70 bg-card", isOpen && "border-primary")}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setOpen(isOpen ? null : g.id)}
          className="press flex w-full items-start gap-3 p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <GoalIcon type={g.type} className="size-8 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 break-words text-base font-semibold leading-snug">{g.name}</span>
              {reached && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                  Reached
                </span>
              )}
            </div>
            {sub && <span className="block text-xs text-muted-foreground">{sub}</span>}
            {g.loanState ? <LoanRepaid g={g} /> : <Saved g={g} />}
            {g.loanState && g.current > 0 && (
              <p className="tabular text-xs text-muted-foreground">
                {formatINRCompact(g.current)} saved to close it early
              </p>
            )}
          </div>
          <ChevronDown
            className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")}
            aria-hidden
          />
        </button>

        {isOpen && (
          <div id={panelId} className="expand-in space-y-3 border-t px-4 pb-3 pt-3">
            {g.type === "retirement" && g.retirementSpending && (
              <p className="text-xs text-muted-foreground">
                Plans for {formatINR(g.retirementSpending.monthlyToday)}/month in today&apos;s buying power for {g.retirementSpending.years} years.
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
                      ? "Picked by you"
                      : g.lines.length
                        ? "Picked by the app"
                        : "No money linked"}
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-mr-2 min-h-11 text-primary"
                  onClick={() => setChoosing(g)}
                >
                  Choose investments
                </Button>
              </div>
              {g.lines.length > 0 && (
                <ul className="divide-y">
                  {g.lines.map((l) => (
                    <li key={l.investment.id} className="flex items-center gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{investmentTitle(l.investment)}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {investmentSub(l.investment)}
                          {l.percent < 99.5 ? ` · ${Math.max(1, Math.round(l.percent))}% of it` : ""}
                        </span>
                      </span>
                      <span className="tabular shrink-0 text-sm">{formatINR(l.value)}</span>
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
                    <li key={`${bill.date}-${index}`} className="flex justify-between gap-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="break-words">{bill.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(bill.date)}</p>
                      </div>
                      <span className="tabular shrink-0">{formatINR(bill.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="flex items-start justify-between gap-3 border-t pt-3">
              <DeleteGoalButton id={g.id} loanId={g.loanId} />
              <EditGoalButton goal={g} today={today} />
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {saving.length > 0 && (
        <section aria-labelledby="goals-saving-h" className="space-y-3">
          <h2 id="goals-saving-h" className="px-0.5 font-semibold">
            Goals <span className="text-sm font-normal text-muted-foreground">{saving.length}</span>
          </h2>
          <ul className="space-y-3">{saving.map(row)}</ul>
        </section>
      )}
      {loans.length > 0 && (
        <section aria-labelledby="goals-loans-h" className="space-y-3">
          <h2 id="goals-loans-h" className="px-0.5 font-semibold">
            Loans to close <span className="text-sm font-normal text-muted-foreground">{loans.length}</span>
          </h2>
          <ul className="space-y-3">{loans.map(row)}</ul>
        </section>
      )}
      {choosing && (
        <ChooseSheet goal={choosing} goals={goals} investments={investments} links={links} onClose={closeChoose} />
      )}
    </div>
  );
}
