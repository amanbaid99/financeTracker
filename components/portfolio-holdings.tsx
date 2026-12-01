"use client";

import {
  Coins,
  type LucideIcon,
  Palmtree,
  PieChart,
  Plus,
  ScrollText,
  Search,
  Shapes,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useCallback, useState } from "react";
import { InvestmentSheet } from "@/components/investment-sheet";
import { useQuickAction } from "@/components/quick-add";
import { clearParam } from "@/lib/clear-param";
import { Input, Select } from "@/components/ui/input";
import {
  visibleHoldings,
  type HoldingSort,
} from "@/lib/portfolio-view";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import {
  ASSET_CLASSES,
  type PortfolioHolding,
  type AssetClass,
} from "@/lib/portfolio";
import type { Investment, Link } from "@/lib/tracker";

const slotOf = (key: string) =>
  ASSET_CLASSES.find((c) => c.key === key)?.slot ?? 7;
/** Search and sort only help once the list is long. */
const LONG_LIST = 8;
const ICONS: Record<AssetClass, LucideIcon> = {
  equity: TrendingUp,
  debt: ScrollText,
  hybrid: PieChart,
  gold: Coins,
  cash: Wallet,
  retirement: Palmtree,
  other: Shapes,
};

/** A soft circle in the asset class colour, with an icon for the kind. */
function HoldingIcon({ assetClass }: { assetClass: AssetClass }) {
  const Icon = ICONS[assetClass] ?? Shapes;
  const colour = `var(--series-${slotOf(assetClass)})`;
  return (
    <span
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl"
      style={{
        background: `color-mix(in srgb, ${colour} 16%, transparent)`,
        color: colour,
      }}
      aria-hidden
    >
      <Icon className="size-[18px]" />
    </span>
  );
}

/** Every holding; tap one to edit it, or add one that isn't on a goal yet. */
export function PortfolioHoldings({
  holdings,
  investments,
  links,
  assetClass = null,
  onClearClass,
  autoAdd = false,
  initialCategory = null,
}: {
  assetClass?: AssetClass | null;
  onClearClass?: () => void;
  autoAdd?: boolean;
  initialCategory?:string|null;
  holdings: PortfolioHolding[];
  investments: Investment[];
  links: Link[];
}) {
  const [open, setOpen] = useState<Investment | "new" | null>(
    autoAdd ? "new" : null,
  );
  const [suggestedCategory,setSuggestedCategory]=useState(initialCategory);
  const close = useCallback(() => {
    setOpen(null);
    setSuggestedCategory(null);
    clearParam("do");
    clearParam("category");
  }, []);
  useQuickAction(
    "add",
    useCallback(() => setOpen("new"), []),
  );
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<HoldingSort>("value");
  const shown = visibleHoldings(holdings, query, assetClass, sort);
  const activeLabel = ASSET_CLASSES.find((c) => c.key === assetClass)?.label;
  const filtered = !!query.trim() || !!assetClass;
  const reset = () => {
    setQuery("");
    onClearClass?.();
  };
  const byId = new Map(investments.map((i) => [i.id, i]));

  return (
    <>
      <div className="space-y-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="holdings-h" className="font-semibold">
            Holdings
          </h2>
          <p className="text-xs text-muted-foreground" role="status">
            {filtered
              ? `${shown.length} of ${holdings.length}`
              : holdings.length}
          </p>
        </div>
        {holdings.length >= LONG_LIST && (
          <>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                aria-label="Search holdings"
                placeholder="Search holdings"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-11 pl-9"
              />
            </div>
            {/* Sort sits on the left so the floating + never covers it. */}
            <div className="flex flex-wrap items-center gap-3">
              <Select
                aria-label="Sort holdings"
                value={sort}
                onChange={(e) => setSort(e.target.value as HoldingSort)}
                className="h-11 w-auto max-w-full text-sm"
              >
                <option value="value">Largest value</option>
                <option value="name">Name A to Z</option>
              </Select>
              {activeLabel ? (
                <button
                  type="button"
                  onClick={onClearClass}
                  aria-label="Clear asset filter"
                  className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl bg-primary-soft px-3 text-xs font-medium text-primary"
                >
                  {activeLabel}
                  <X className="size-3.5 shrink-0" aria-hidden />
                </button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  All asset classes
                </span>
              )}
            </div>
          </>
        )}
        {holdings.length < LONG_LIST && activeLabel && (
          <button
            type="button"
            onClick={onClearClass}
            aria-label="Clear asset filter"
            className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl bg-primary-soft px-3 text-xs font-medium text-primary"
          >
            {activeLabel}
            <X className="size-3.5 shrink-0" aria-hidden />
          </button>
        )}
      </div>
      {shown.length === 0 && holdings.length > 0 && (
        <div className="space-y-2 px-4 pb-4 text-sm">
          <p className="text-muted-foreground">
            No holdings match these filters.
          </p>
          <button
            type="button"
            onClick={reset}
            className="min-h-11 font-medium text-primary"
          >
            Clear filters
          </button>
        </div>
      )}
      <ul className="divide-y" aria-label="Holdings">
        {shown.map((h) => {
          const inv = byId.get(h.id);
          return (
            <li key={h.id}>
              <button
                type="button"
                disabled={!inv}
                onClick={() => inv && setOpen(inv)}
                aria-label={`Edit ${h.name}`}
                className="press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/60"
              >
                <HoldingIcon assetClass={h.assetClass} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words text-sm font-medium leading-snug">
                    {h.name}
                  </span>
                  <span className="tabular mt-0.5 block text-xs text-muted-foreground">
                    {h.kindLabel}
                    {h.monthlySip > 0 && ` · ${formatINR(h.monthlySip)}/mo`}
                  </span>
                </span>
                <span className="tabular shrink-0 text-sm font-medium">
                  {formatINR(h.value)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="px-5 pb-4 pt-2 sm:px-6">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setOpen("new")}
        >
          <Plus /> Add an investment or saving
        </Button>
      </div>
      {open && (
        <InvestmentSheet
          goalId={null}
          linkedIds={[]}
          investment={open === "new" ? null : open}
          percent={null}
          investments={investments}
          links={links}
          onClose={close}
          prefill={open==="new"&&suggestedCategory?{fundCategory:suggestedCategory,value:0,monthlySip:0}:undefined}
          fromPlan={false}
        />
      )}
    </>
  );
}
