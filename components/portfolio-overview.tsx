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
  // One card (owner, 24 Dec 2026): how many and where the money is, then
  // every holding. Update and Add sit by the What you own heading.
  return (
    <section
      className="surface-card overflow-hidden rounded-3xl border border-border/60 bg-card"
      aria-label="Holdings by asset"
    >
      {p.holdings.length > 0 && (
        <section className="border-b p-4" aria-label="Portfolio overview">
          <p className="text-xs text-muted-foreground">
            {p.holdings.length}{" "}
            {p.holdings.length === 1 ? "holding" : "holdings"}
            {p.monthlySips > 0 &&
              ` · ${formatINR(p.monthlySips)} a month going in`}
            {imported && ` · CAS imported ${imported}`}
          </p>
          <div className="mt-3">
            <h3 className="sr-only">Where your money is</h3>
            <AllocationBar
              classes={p.classes}
              active={assetClass}
              onSelect={setAssetClass}
            />
          </div>
        </section>
      )}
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
  );
}
