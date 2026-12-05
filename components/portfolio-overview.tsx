"use client";

import { useState } from "react";
import { AllocationBar, CompactAllocation } from "@/components/allocation-bar";
import { PortfolioHoldings } from "@/components/portfolio-holdings";
import { formatINR } from "@/lib/format";
import { editedDate } from "@/lib/portfolio-view";
import {
  ASSET_CLASSES,
  type AssetClass,
  type Portfolio,
} from "@/lib/portfolio";
import type { Investment, Link } from "@/lib/tracker";
import { cn } from "@/lib/utils";

export function PortfolioOverview({
  portfolio: p,
  investments,
  links,
  review,
  lastImportAt,
  autoAdd = false,
  initialCategory = null,
}: {
  portfolio: Portfolio;
  investments: Investment[];
  links: Link[];
  review: React.ReactNode;
  lastImportAt: string | null;
  autoAdd?: boolean;
  initialCategory?: string | null;
}) {
  const [assetClass, setAssetClass] = useState<AssetClass | null>(null);
  const [view, setView] = useState<"asset" | "kind">("asset");
  const kindSlot = (c: AssetClass) =>
    ASSET_CLASSES.find((x) => x.key === c)?.slot ?? 7;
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
                  ["asset", "Asset"],
                  ["kind", "Instrument"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => {
                    setView(key);
                    if (key === "kind") setAssetClass(null);
                  }}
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
          ) : (
            <CompactAllocation
              label="By instrument"
              items={p.kinds.map((k) => ({
                key: k.label,
                label: k.label,
                value: k.value,
                share: k.share,
                slot: kindSlot(k.assetClass),
              }))}
            />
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
        <PortfolioHoldings
          holdings={p.holdings}
          investments={investments}
          links={links}
          assetClass={assetClass}
          onClearClass={() => setAssetClass(null)}
          autoAdd={autoAdd}
          initialCategory={initialCategory}
        />
      </section>
    </>
  );
}
