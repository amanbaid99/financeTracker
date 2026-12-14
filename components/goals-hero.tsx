import { TrendingDown, TrendingUp } from "lucide-react";
import { formatDate, formatINR, formatINRCompact, pct } from "@/lib/format";
import type { NetWorthChange } from "@/lib/home";
import { goalsTotals } from "@/lib/goal-aim";
import { goalsPulse } from "@/lib/goal-summary";
import type { TrackedGoal } from "@/lib/tracker";

/** "−₹1,79,483" for a negative amount. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;

/**
 * The dark card on Goals: net worth (what you own less what you owe), then
 * saved of target and a bar, then how many goals are on track or have been
 * reached (taps down to the list). The monthly gap lives on Budget.
 */
export function GoalsHero({
  goals,
  netWorth = null,
}: {
  goals: TrackedGoal[];
  netWorth?: { own: number; owe: number; change: NetWorthChange | null } | null;
}) {
  const t = goalsTotals(goals);
  const p = goalsPulse(goals);
  const counts = [
    p.onTrack > 0 && `${p.onTrack} on track`,
    p.reached > 0 && `${p.reached} reached`,
  ].filter(Boolean) as string[];
  return (
    <section
      aria-label="Goals summary"
      className="hero-card rounded-[28px] p-5 lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-10 lg:gap-y-5 lg:p-7"
    >
      {netWorth && (
        <div
          role="group"
          aria-label="Net worth"
          className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-white/10 pb-4 lg:col-span-2 lg:mb-0"
        >
          <div>
            <p className="text-sm text-hero-muted">Net worth</p>
            <p className="tabular mt-0.5 text-2xl font-semibold tracking-tight">
              {signed(netWorth.own - netWorth.owe)}
            </p>
          </div>
          <div className="tabular text-right text-xs text-hero-muted">
            <p>
              Own {formatINRCompact(netWorth.own)} · Owe{" "}
              {formatINRCompact(netWorth.owe)}
            </p>
            {netWorth.change && (
              <p className="mt-0.5 inline-flex items-center gap-1">
                {netWorth.change.amount > 0 ? (
                  <TrendingUp
                    className="size-3.5 text-hero-accent"
                    aria-hidden
                  />
                ) : (
                  <TrendingDown
                    className="size-3.5 text-hero-danger"
                    aria-hidden
                  />
                )}
                {netWorth.change.amount > 0 ? "Up" : "Down"}{" "}
                {formatINR(Math.abs(netWorth.change.amount))} since{" "}
                {formatDate(netWorth.change.since).replace(/ \d{4}$/, "")}
              </p>
            )}
          </div>
        </div>
      )}
      {/* Laptop: the amount on the left, progress and counts on the right. */}
      <div>
        <p className="text-sm text-hero-muted">Saved for your goals</p>
        <p className="tabular mt-1 break-words text-[2.5rem] font-semibold leading-none tracking-tight lg:text-5xl">
          {formatINRCompact(t.saved)}
        </p>
        {t.target > 0 && (
          <p className="tabular mt-2 text-sm text-hero-muted">
            of {formatINRCompact(t.target)} · {pct(t.progress)}
          </p>
        )}
      </div>
      <div>
        {t.target > 0 && (
          <div
            className="mt-4 lg:mt-0 h-2 overflow-hidden rounded-full bg-hero-chip"
            aria-hidden
          >
            <div
              className="h-full rounded-full bg-hero-accent"
              style={{ width: `${t.progress * 100}%` }}
            />
          </div>
        )}
        {counts.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-sm lg:mt-3 lg:border-t-0 lg:pt-0">
            {counts.length > 0 && (
              <li>
                <a
                  href="#your-goals"
                  aria-label={`${counts.join(", ")}, see your goals`}
                  className="press tabular block"
                >
                  {counts.join(" · ")}
                </a>
              </li>
            )}
          </ul>
        )}
      </div>
    </section>
  );
}
