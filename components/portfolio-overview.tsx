"use client";

import { useState } from "react";
import { AllocationBar } from "@/components/allocation-bar";
import { PortfolioHoldings } from "@/components/portfolio-holdings";
import { formatINR } from "@/lib/format";
import { editedDate } from "@/lib/portfolio-view";
import { type AssetClass, type Portfolio } from "@/lib/portfolio";
import type { Investment, Link } from "@/lib/tracker";

/**
 * What you own on Goals: where the money sits by asset, then every holding.
 * The goals above already show the money by goal.
 */
export function PortfolioOverview({
  portfolio: p,
  investments,
  links,
  lastImportAt,
  autoAdd = false,
  initialCategory = null,
}: {
  portfolio: Portfolio;
  investments: Investment[];
  links: Link[];
  lastImportAt: string | null;
  autoAdd?: boolean;
  initialCategory?: string | null;
}) {
  const [assetClass, setAssetClass] = useState<AssetClass | null>(null);
  const imported = editedDate(lastImportAt);
  return (
    <>
      {p.holdings.length > 0 && (
        <section
          className="surface-card rounded-3xl border border-border/60 bg-card p-4"
          aria-label="Portfolio overview"
        >
          <p className="text-xs text-muted-foreground">
            {p.holdings.length}{" "}
            {p.holdings.length === 1 ? "holding" : "holdings"}
            {p.monthlySips > 0 &&
              ` · ${formatINR(p.monthlySips)} a month going in`}
          </p>
          <div className="mt-3">
            <h3 className="text-sm font-semibold">Where your money is</h3>
            <AllocationBar
              classes={p.classes}
              active={assetClass}
              onSelect={setAssetClass}
            />
          </div>
          {imported && (
            <p className="mt-3 border-t pt-2 text-[11px] text-muted-foreground">
              CAS imported {imported}
            </p>
          )}
        </section>
      )}
      <section
        className="surface-card overflow-hidden rounded-3xl border border-border/60 bg-card"
        aria-label="Holdings by asset"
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
