import { cn } from "@/lib/utils";
import { formatINR, formatINRCompact, pct } from "@/lib/format";
import { goalsTotals } from "@/lib/goal-aim";
import { goalsPulse } from "@/lib/goal-summary";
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
 * The dark card on Goals: what's saved for your goals, of the total, with
 * a bar and how many are on track (owner, 28 Dec 2026: goals on their own
 * page, net worth on its own).
 */
export function GoalsHero({ goals }: { goals: TrackedGoal[] }) {
  const t = goalsTotals(goals);
  const p = goalsPulse(goals);
  const counts = [
    p.onTrack > 0 && `${p.onTrack} on track`,
    p.reached > 0 && `${p.reached} reached`,
  ].filter(Boolean) as string[];
  return (
    <section
      aria-label="Goals summary"
      className="hero-card space-y-3 rounded-[28px] p-5 lg:p-7"
    >
      <div>
        <p className="text-sm text-hero-muted">Saved for your goals</p>
        <p className="tabular mt-1 text-3xl font-semibold tracking-tight lg:text-4xl">
          {formatINRCompact(t.saved)}
        </p>
      </div>
      {t.target > 0 && <Bar share={t.progress} />}
      <p className="tabular flex justify-between gap-3 text-xs text-hero-muted">
        {t.target > 0 && (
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
    </section>
  );
}

/**
 * The dark card on Net worth: what you own less what you owe, with a bar
 * of the two.
 */
export function NetWorthHero({ own, owe }: { own: number; owe: number }) {
  const gross = own + owe;
  return (
    <section
      role="group"
      aria-label="Net worth"
      className="hero-card space-y-3 rounded-[28px] p-5 lg:p-7"
    >
      <div>
        <p className="text-sm text-hero-muted">Net worth</p>
        <p
          className={cn(
            "tabular mt-1 text-3xl font-semibold tracking-tight lg:text-4xl",
            own - owe < 0 ? "text-hero-negative" : "text-hero-positive",
          )}
        >
          {signed(own - owe)}
        </p>
      </div>
      {gross > 0 && (
        <div className="flex h-1.5 gap-1" aria-hidden>
          {own > 0 && (
            <span
              className="h-full rounded-full bg-hero-positive"
              style={{ width: `${Math.max(2, (own / gross) * 100)}%` }}
            />
          )}
          {owe > 0 && (
            <span className="h-full min-w-[2%] flex-1 rounded-full bg-hero-negative" />
          )}
        </div>
      )}
      <p className="tabular flex justify-between gap-3 text-xs text-hero-muted">
        <span>Own {formatINRCompact(own)}</span>
        <span>Owe {formatINRCompact(owe)}</span>
      </p>
    </section>
  );
}
