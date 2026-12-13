"use client";

import { useState } from "react";
import { AllocationBar, CompactAllocation } from "@/components/allocation-bar";
import { GoalHoldings } from "@/components/goal-holdings";
import { PortfolioHoldings } from "@/components/portfolio-holdings";
import { goalHoldings } from "@/lib/goal-holdings";
import { formatINR } from "@/lib/format";
import { editedDate } from "@/lib/portfolio-view";
import { type AssetClass, type Portfolio } from "@/lib/portfolio";
import type { Investment, Link, TrackedGoal } from "@/lib/tracker";
import { cn } from "@/lib/utils";

type View = "goal" | "asset";

export function PortfolioOverview({
  portfolio: p,
  investments,
  links,
  goals,
  today,
  review,
  lastImportAt,
  autoAdd = false,
  initialCategory = null,
}: {
  portfolio: Portfolio;
  investments: Investment[];
  links: Link[];
  goals: TrackedGoal[];
  today: string;
  review: React.ReactNode;
  lastImportAt: string | null;
  autoAdd?: boolean;
  initialCategory?: string | null;
}) {
  const [assetClass, setAssetClass] = useState<AssetClass | null>(null);
  const [goalFilter, setGoalFilter] = useState<string | null>(null);
  // Goals first (owner, 13 Dec 2026).
  const [view, setView] = useState<View>("goal");
  const pick = (v: View) => {
    setView(v);
    setAssetClass(null);
    setGoalFilter(null);
  };
  const byGoal = goalHoldings(goals, investments, today);
  const total = p.holdings.reduce((s, h) => s + h.value, 0);
  const goalItems = [
    ...byGoal.groups
      .filter((g) => g.value > 0)
      .map((g, i) => ({
        key: g.goal.id,
        label: g.goal.name,
        value: g.value,
        share: total > 0 ? g.value / total : 0,
        slot: (i % 6) + 1,
      })),
    ...(byGoal.unlinkedValue > 0
      ? [
          {
            key: "unlinked",
            label: "Not linked to a goal",
            value: byGoal.unlinkedValue,
            share: total > 0 ? byGoal.unlinkedValue / total : 0,
            slot: 7,
          },
        ]
      : []),
  ];
  const imported = editedDate(lastImportAt);
  return (
    <>
      <section
        className="surface-card rounded-3xl border border-border/60 bg-card p-4"
        aria-label="Portfolio overview"
      >
        <p className="text-xs text-muted-foreground">
          {p.holdings.length} {p.holdings.length === 1 ? "holding" : "holdings"}
          {p.monthlySips > 0 &&
            ` · ${formatINR(p.monthlySips)} a month going in`}
        </p>
        <div data-guide="allocation" className="mt-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="whitespace-nowrap text-sm font-semibold">
              Where your money is
            </h2>
            <div
              className="flex shrink-0 gap-1 rounded-lg bg-muted p-1"
              role="tablist"
              aria-label="Group by"
            >
              {(
                [
                  ["goal", "Goals"],
                  ["asset", "Asset"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => pick(key)}
                  className={cn(
                    "min-h-7 rounded-md px-2.5 text-xs",
                    view === key
                      ? "bg-card font-medium shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {view === "asset" ? (
            <AllocationBar
              classes={p.classes}
              active={assetClass}
              onSelect={setAssetClass}
            />
          ) : goalItems.length > 0 ? (
            <CompactAllocation
              label="By goal"
              items={goalItems}
              active={goalFilter}
              onSelect={setGoalFilter}
            />
          ) : (
            <p className="pt-3 text-sm text-muted-foreground">
              No money is linked to a goal yet.
            </p>
          )}
        </div>
        {imported && (
          <p className="mt-3 border-t pt-2 text-[11px] text-muted-foreground">
            CAS imported {imported}
          </p>
        )}
      </section>
      {review}
      <section
        className="surface-card overflow-hidden rounded-3xl border border-border/60 bg-card"
        aria-labelledby="holdings-h"
      >
        {view === "goal" ? (
          <GoalHoldings
            {...byGoal}
            holdings={p.holdings}
            investments={investments}
            links={links}
            today={today}
            goalFilter={goalFilter}
            onClearFilter={() => setGoalFilter(null)}
            autoAdd={autoAdd}
            initialCategory={initialCategory}
          />
        ) : (
          <PortfolioHoldings
            holdings={p.holdings}
            investments={investments}
            links={links}
            assetClass={assetClass}
            onClearClass={() => setAssetClass(null)}
            autoAdd={autoAdd}
            initialCategory={initialCategory}
          />
        )}
      </section>
    </>
  );
}
