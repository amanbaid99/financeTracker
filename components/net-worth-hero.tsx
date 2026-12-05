import { ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { formatDate, formatINR, formatINRCompact } from "@/lib/format";
import type { NetWorthChange } from "@/lib/home";
import { cn } from "@/lib/utils";

/** "−₹1,79,483" for a negative amount. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;

/**
 * Net worth at a glance: the number, and one bar of what you own against
 * what you owe. On Home the whole card opens Net worth.
 */
export function NetWorthHero({
  own,
  owe,
  label = "Your money",
  href,
  debtLine,
  hideTitle = false,
  change = null,
  wide = false,
}: {
  own: number;
  owe: number;
  /** Accessible name of the section. */
  label?: string;
  /** Makes the card a link (Home). */
  href?: string;
  /** One line about paying loans off (Home). */
  debtLine?: string | null;
  /** Leave out the "Net worth" label when the page title already says it. */
  hideTitle?: boolean;
  /** Change since about a month ago, from recorded updates. */
  change?: NetWorthChange | null;
  /** Laptop: the number on the left, the own and owe bar on the right. */
  wide?: boolean;
}) {
  const total = own + owe;
  // Keep a sliver of each side visible so a small amount still shows.
  const ownPct = total ? Math.min(97, Math.max(3, (own / total) * 100)) : 100;
  const body = (
    <>
      <div>
        <div
          className={
            hideTitle && !href
              ? "sr-only"
              : "flex items-start justify-between gap-3"
          }
        >
          <p className="text-sm text-hero-muted">Net worth</p>
          {href && (
            <span className="-mr-1 -mt-1 inline-flex size-9 items-center justify-center rounded-full bg-hero-chip">
              <ChevronRight className="size-4" aria-hidden />
            </span>
          )}
        </div>
        <p className="tabular mt-1 break-words text-[2.5rem] font-semibold leading-none tracking-tight">
          {signed(own - owe)}
        </p>
        {change && (
          <p className="tabular mt-3 inline-flex items-center gap-1.5 rounded-full bg-hero-chip px-3 py-1 text-xs font-medium">
            {change.amount > 0 ? (
              <TrendingUp className="size-3.5 text-hero-accent" aria-hidden />
            ) : (
              <TrendingDown className="size-3.5 text-hero-danger" aria-hidden />
            )}
            <span>
              {change.amount > 0 ? "Up" : "Down"}{" "}
              {formatINR(Math.abs(change.amount))} since{" "}
              {formatDate(change.since).replace(/ \d{4}$/, "")}
            </span>
          </p>
        )}
      </div>
      <div className={cn("mt-7 space-y-2.5", wide && "lg:mt-0")}>
        <div className="flex h-3 gap-1" aria-hidden>
          {own > 0 || !owe ? (
            <span
              className="h-full rounded-full bg-hero-accent"
              style={{ width: owe ? `${ownPct}%` : "100%" }}
            />
          ) : null}
          {owe > 0 && (
            <span
              className="h-full flex-1 rounded-full bg-hero-danger"
              style={own > 0 ? undefined : { width: "100%" }}
            />
          )}
        </div>
        <dl className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <dt className="text-xs text-hero-muted">You own</dt>
            <dd className="tabular text-lg font-semibold">
              {formatINRCompact(own)}
            </dd>
          </div>
          <div className="min-w-0 text-right">
            <dt className="text-xs text-hero-muted">You owe</dt>
            <dd className="tabular text-lg font-semibold">
              {formatINRCompact(owe)}
            </dd>
          </div>
        </dl>
      </div>
      {debtLine && (
        <p className="mt-4 border-t border-white/10 pt-3 text-xs text-hero-muted">
          {debtLine}
        </p>
      )}
    </>
  );
  return (
    <section aria-label={label} data-guide="net-worth">
      {href ? (
        <Link
          href={href}
          aria-label="View net worth and holdings"
          className="press hero-card block rounded-[28px] p-5"
        >
          {body}
        </Link>
      ) : (
        <div
          className={cn(
            "hero-card rounded-[28px] p-5",
            wide && "lg:grid lg:grid-cols-2 lg:items-center lg:gap-10 lg:p-7",
          )}
        >
          {body}
        </div>
      )}
    </section>
  );
}
