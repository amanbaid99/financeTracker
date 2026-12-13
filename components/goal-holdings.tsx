"use client";

import { ChevronDown, Plus, X } from "lucide-react";
import { useCallback, useState } from "react";
import { GoalIcon } from "@/components/goal-icon";
import { InvestmentSheet } from "@/components/investment-sheet";
import { HoldingIcon } from "@/components/portfolio-holdings";
import { useQuickAction } from "@/components/quick-add";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { clearParam } from "@/lib/clear-param";
import { formatINR, formatINRCompact } from "@/lib/format";
import type { GoalHoldingGroup, GoalHoldingRow } from "@/lib/goal-holdings";
import { goalStatus } from "@/lib/goal-status";
import type { Tone } from "@/lib/goal-summary";
import { holdingLabel } from "@/lib/holding-label";
import type { PortfolioHolding } from "@/lib/portfolio";
import type { Investment, Link } from "@/lib/tracker";
import { cn } from "@/lib/utils";

const CHIP: Record<Tone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  muted: "bg-muted text-muted-foreground",
};

const pctText = (n: number) => `${Math.round(n * 100)}%`;

type Editing =
  | { goal: GoalHoldingGroup["goal"] | null; row: GoalHoldingRow | null }
  | "new";

/**
 * Goal based view of what you own: each goal, then the holdings that pay
 * for it with that goal's share. Tap a holding to edit it (and its share of
 * the goal), or add one to a goal.
 */
export function GoalHoldings({
  groups,
  unlinked,
  unlinkedValue,
  holdings,
  investments,
  links,
  today,
  goalFilter = null,
  onClearFilter,
  autoAdd = false,
  initialCategory = null,
}: {
  groups: GoalHoldingGroup[];
  unlinked: GoalHoldingRow[];
  unlinkedValue: number;
  holdings: PortfolioHolding[];
  investments: Investment[];
  links: Link[];
  today: string;
  goalFilter?: string | null;
  onClearFilter?: () => void;
  autoAdd?: boolean;
  initialCategory?: string | null;
}) {
  const [editing, setEditing] = useState<Editing | null>(
    autoAdd ? "new" : null,
  );
  const [suggestedCategory, setSuggestedCategory] = useState(initialCategory);
  // Every goal starts open; tapping a header folds it.
  const [folded, setFolded] = useState<Set<string>>(() => new Set());
  const close = useCallback(() => {
    setEditing(null);
    setSuggestedCategory(null);
    clearParam("do");
    clearParam("category");
  }, []);
  useQuickAction(
    "add",
    useCallback(() => setEditing("new"), []),
  );
  const info = new Map(holdings.map((h) => [h.id, h]));
  const toggle = (id: string) =>
    setFolded((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const shown = goalFilter
    ? groups.filter((g) => g.goal.id === goalFilter)
    : groups;
  // The page has its own Not linked section with a Link button, so the list
  // only shows them when that part of the bar is picked.
  const showUnlinked = unlinked.length > 0 && goalFilter === "unlinked";
  const filterName =
    goalFilter === "unlinked"
      ? "Not linked to a goal"
      : groups.find((g) => g.goal.id === goalFilter)?.goal.name;

  const row = (r: GoalHoldingRow, goal: GoalHoldingGroup["goal"] | null) => {
    const h = info.get(r.investment.id);
    const name = h?.name ?? holdingLabel(r.investment);
    const parts = [
      h?.kindLabel,
      r.percent < 99.99 ? `${Math.round(r.percent)}% of it` : null,
      r.monthlySip > 0 ? `${formatINR(r.monthlySip)}/mo` : null,
    ].filter(Boolean);
    return (
      <li key={r.investment.id}>
        <button
          type="button"
          onClick={() => setEditing({ goal, row: r })}
          aria-label={goal ? `Edit ${name} in ${goal.name}` : `Edit ${name}`}
          className="press flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <HoldingIcon
            assetClass={h?.assetClass ?? "other"}
            className="size-9 rounded-xl"
          />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 break-words text-sm font-medium leading-snug">
              {name}
            </span>
            {parts.length > 0 && (
              <span className="tabular mt-0.5 block text-xs text-muted-foreground">
                {parts.join(" · ")}
              </span>
            )}
          </span>
          <span className="tabular shrink-0 text-sm font-medium">
            {formatINR(r.value)}
          </span>
        </button>
      </li>
    );
  };

  const sheetFor = (e: Editing) => {
    if (e === "new")
      return (
        <InvestmentSheet
          goalId={null}
          linkedIds={[]}
          investment={null}
          percent={null}
          investments={investments}
          links={links}
          onClose={close}
          prefill={
            suggestedCategory
              ? { fundCategory: suggestedCategory, value: 0, monthlySip: 0 }
              : undefined
          }
          fromPlan={false}
        />
      );
    const { goal, row: r } = e;
    const linkedIds = goal
      ? links.filter((l) => l.goalId === goal.id).map((l) => l.investmentId)
      : [];
    return (
      <InvestmentSheet
        goalId={goal?.id ?? null}
        goalName={goal?.name}
        linkedIds={linkedIds}
        investment={r?.investment ?? null}
        percent={goal && r ? Math.round(r.percent * 100) / 100 : null}
        investments={investments}
        links={links}
        onClose={close}
        fromPlan={false}
      />
    );
  };

  return (
    <>
      <div className="flex items-baseline justify-between gap-2 p-4 pb-2">
        <h2 id="holdings-h" className="font-semibold">
          By goal
        </h2>
        <p className="text-xs text-muted-foreground" role="status">
          {groups.length} {groups.length === 1 ? "goal" : "goals"}
        </p>
      </div>
      {filterName && (
        <div className="px-4 pb-2">
          <button
            type="button"
            onClick={onClearFilter}
            aria-label="Clear goal filter"
            className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl bg-primary-soft px-3 text-xs font-medium text-primary"
          >
            <span className="truncate">{filterName}</span>
            <X className="size-3.5 shrink-0" aria-hidden />
          </button>
        </div>
      )}
      <ul
        className="space-y-3 px-3 pb-3"
        aria-label="Goals and their investments"
      >
        {shown.map((g) => {
          const open = !folded.has(g.goal.id);
          const panel = `gh-${g.goal.id}`;
          const status = goalStatus(g.goal, today);
          return (
            <li
              key={g.goal.id}
              className={cn(
                "overflow-hidden rounded-3xl border border-border/60 transition-colors",
                open ? "bg-muted/30" : "bg-card",
              )}
            >
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panel}
                onClick={() => toggle(g.goal.id)}
                className="press flex w-full items-start gap-3 p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <GoalIcon type={g.goal.type} tinted />
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 break-words text-sm font-semibold leading-snug">
                      {g.goal.name}
                    </span>
                    <span className="tabular shrink-0 text-sm font-semibold">
                      {formatINR(g.value)}
                    </span>
                  </span>
                  {g.progress !== null && (
                    <Progress
                      className="h-1.5"
                      value={g.progress * 100}
                      tone={g.progress >= 1 ? "success" : "neutral"}
                      label={`${g.goal.name} progress`}
                    />
                  )}
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="tabular text-xs text-muted-foreground">
                      {g.aim !== null && g.progress !== null
                        ? `${pctText(g.progress)} of ${formatINRCompact(g.aim)}`
                        : `${g.rows.length} linked`}
                      {g.monthlySip > 0 &&
                        ` · ${formatINRCompact(g.monthlySip)}/mo`}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium",
                        CHIP[status.tone],
                      )}
                    >
                      {status.label}
                    </span>
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "mt-1 size-4 shrink-0 text-muted-foreground transition-transform",
                    open && "rotate-180",
                  )}
                  aria-hidden
                />
              </button>
              <RequiredLine group={g} />
              {open && (
                <div id={panel} className="expand-in px-1 pb-2">
                  {g.rows.length > 0 ? (
                    <ul
                      className="space-y-0.5"
                      aria-label={`${g.goal.name} investments`}
                    >
                      {g.rows.map((r) => row(r, g.goal))}
                    </ul>
                  ) : (
                    <p className="px-2 py-1 text-sm text-muted-foreground">
                      Nothing linked yet.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing({ goal: g.goal, row: null })}
                    className="press mt-1 flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 text-sm font-medium text-primary hover:bg-primary-soft"
                  >
                    <Plus className="size-4" aria-hidden />
                    Add to {g.goal.name}
                  </button>
                </div>
              )}
            </li>
          );
        })}
        {showUnlinked && (
          <li className="overflow-hidden rounded-3xl border border-dashed border-border">
            <div className="flex items-baseline justify-between gap-2 px-4 pb-1 pt-3">
              <span className="text-sm font-semibold">
                Not linked to a goal
              </span>
              <span className="tabular text-sm font-semibold">
                {formatINR(unlinkedValue)}
              </span>
            </div>
            <ul
              className="space-y-0.5 px-1 pb-2"
              aria-label="Not linked to a goal"
            >
              {unlinked.map((r) => row(r, null))}
            </ul>
          </li>
        )}
      </ul>
      <div className="px-5 pb-4 pt-1 sm:px-6">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setEditing("new")}
        >
          <Plus /> Add an investment or saving
        </Button>
      </div>
      {editing && sheetFor(editing)}
    </>
  );
}

/**
 * Required a month next to what your own SIPs put in, so you know what to
 * set. Shown on every goal card, folded or not.
 */
function RequiredLine({ group: g }: { group: GoalHoldingGroup }) {
  if (g.goal.loanState && g.goal.emisCloseFirst) return null;
  if (g.required === null)
    return (
      <p className="mx-3 mb-3 rounded-2xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        Add a date to this goal to see what it needs a month.
      </p>
    );
  const more = g.required - g.ownMonthly;
  return (
    <div
      className="mx-3 mb-3 flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-3 py-2"
      role="group"
      aria-label={`${g.goal.name} required a month`}
    >
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">Required a month</p>
        <p className="tabular text-base font-semibold">
          {formatINR(g.required)}
        </p>
      </div>
      <div className="min-w-0 text-right">
        <p className="tabular text-[11px] text-muted-foreground">
          Your SIPs {formatINR(g.ownMonthly)}
        </p>
        {more > 0 ? (
          <p className="tabular text-sm font-semibold text-warning">
            {formatINR(more)} more
          </p>
        ) : (
          <p className="text-sm font-semibold text-success">
            {more < 0 ? `${formatINR(-more)} extra` : "Covered"}
          </p>
        )}
      </div>
    </div>
  );
}
