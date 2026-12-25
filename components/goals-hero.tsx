import { GoalsTrend } from "@/components/goals-trend";
import { cn } from "@/lib/utils";
import { formatINR, formatINRCompact, pct } from "@/lib/format";
import { goalsTotals } from "@/lib/goal-aim";
import { goalsPulse } from "@/lib/goal-summary";
import type { TrendPoint } from "@/lib/net-worth-trend";
import type { TrackedGoal } from "@/lib/tracker";

/** "−₹1,79,483" for a negative amount. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;

/** A thin bar; keeps a sliver showing so a small share is still visible. */
function Bar({ share }: { share: number }) {
  const width = share > 0 ? Math.max(2, Math.min(100, share * 100)) : 0;
  return (
    <div
      className="h-1.5 overflow-hidden rounded-full bg-hero-chip"
      aria-hidden
    >
      <div
        className="h-full rounded-full bg-hero-accent"
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

/**
 * The dark card on Goals, two halves of the same shape: net worth (what you
 * own less what you owe, and how much of it is owed) and what's saved for
 * your goals (of the total, with a bar). Side by side from 1024px, stacked
 * on a phone. Show trend at the bottom opens both over time.
 */
export function GoalsHero({
  goals,
  netWorth = null,
  trend = [],
}: {
  goals: TrackedGoal[];
  netWorth?: { own: number; owe: number } | null;
  trend?: TrendPoint[];
}) {
  const t = goalsTotals(goals);
  const p = goalsPulse(goals);
  const counts = [
    p.onTrack > 0 && `${p.onTrack} on track`,
    p.reached > 0 && `${p.reached} reached`,
  ].filter(Boolean) as string[];
  const gross = netWorth ? netWorth.own + netWorth.owe : 0;
  const sameAsOwn = !!netWorth && Math.abs(netWorth.own - t.saved) < 1;
  return (
    <section
      aria-label="Goals summary"
      className="hero-card grid gap-5 rounded-[28px] p-5 lg:grid-cols-2 lg:gap-0 lg:p-7"
    >
      {netWorth && (
        <div
          role="group"
          aria-label="Net worth"
          className="space-y-3 border-b border-white/10 pb-5 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-7"
        >
          <div>
            <p className="text-sm text-hero-muted">Net worth</p>
            <p
              className={cn(
                "tabular mt-1 text-3xl font-semibold tracking-tight lg:text-4xl",
                netWorth.own - netWorth.owe < 0
                  ? "text-hero-negative"
                  : "text-hero-positive",
              )}
            >
              {signed(netWorth.own - netWorth.owe)}
            </p>
          </div>
          {gross > 0 && (
            <div className="flex h-1.5 gap-1" aria-hidden>
              {netWorth.own > 0 && (
                <span
                  className="h-full rounded-full bg-hero-positive"
                  style={{
                    width: `${Math.max(2, (netWorth.own / gross) * 100)}%`,
                  }}
                />
              )}
              {netWorth.owe > 0 && (
                <span className="h-full min-w-[2%] flex-1 rounded-full bg-hero-negative" />
              )}
            </div>
          )}
          <p className="tabular flex justify-between gap-3 text-xs text-hero-muted">
            <span>Own {formatINRCompact(netWorth.own)}</span>
            <span>Owe {formatINRCompact(netWorth.owe)}</span>
          </p>
        </div>
      )}
      <div className={netWorth ? "space-y-3 lg:pl-7" : "space-y-3"}>
        <div>
          <p className="text-sm text-hero-muted">Saved for your goals</p>
          {/* When it's everything you own, Own already says the amount
              (owner, 24 Dec 2026): show how far along you are instead. */}
          {sameAsOwn && t.target > 0 ? (
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight lg:text-4xl">
              {pct(t.progress)}{" "}
              <span className="text-base font-normal text-hero-muted">
                of {formatINRCompact(t.target)}
              </span>
            </p>
          ) : (
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight lg:text-4xl">
              {formatINRCompact(t.saved)}
            </p>
          )}
        </div>
        {t.target > 0 && <Bar share={t.progress} />}
        <p className="tabular flex justify-between gap-3 text-xs text-hero-muted">
          {t.target > 0 && !sameAsOwn && (
            <span>
              {pct(t.progress)} of {formatINRCompact(t.target)}
            </span>
          )}
          {counts.length > 0 && (
            <a
              href="#your-goals"
              aria-label={`${counts.join(", ")}, see your goals`}
              className="press relative after:absolute after:-inset-x-2 after:-inset-y-3.5 after:content-['']"
            >
              {counts.join(" · ")}
            </a>
          )}
        </p>
      </div>
      {netWorth && trend.length > 0 && <GoalsTrend points={trend} />}
    </section>
  );
}
