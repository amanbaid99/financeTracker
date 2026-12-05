import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatINR, formatINRCompact, pct } from "@/lib/format";
import { goalsTotals } from "@/lib/goal-aim";
import { goalsPulse } from "@/lib/goal-summary";
import type { TrackedGoal } from "@/lib/tracker";

/**
 * The dark card on Goals: saved of target and a bar, then what goes in each
 * month and the gap (taps through to Budget), how many goals are on track or
 * need attention (taps down to the list), and loans.
 */
export function GoalsHero({ goals }: { goals: TrackedGoal[] }) {
  const t = goalsTotals(goals);
  const p = goalsPulse(goals);
  const hasMoney = p.monthlyIn > 0 || p.monthlyGap > 0;
  const counts = [
    p.onTrack > 0 && { text: `${p.onTrack} on track`, warn: false },
    p.attention > 0 && {
      text: `${p.attention} ${p.attention === 1 ? "needs" : "need"} attention`,
      warn: true,
    },
    p.reached > 0 && { text: `${p.reached} reached`, warn: false },
  ].filter(Boolean) as { text: string; warn: boolean }[];
  const loans =
    t.loans > 0 &&
    `${formatINRCompact(t.loansLeft)} left on ${t.loans === 1 ? "your loan" : `${t.loans} loans`}`;
  return (
    <section
      aria-label="Goals summary"
      className="hero-card rounded-[28px] p-5 lg:grid lg:grid-cols-2 lg:items-center lg:gap-10 lg:p-7"
    >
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
        {(hasMoney || counts.length > 0 || loans) && (
          <ul className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-sm lg:mt-3 lg:border-t-0 lg:pt-0">
            {hasMoney && (
              <li>
                <Link
                  href="/goals/budget"
                  aria-label="Monthly amounts, open Budget"
                  className="press tabular flex items-center justify-between gap-2"
                >
                  <span className="min-w-0">
                    <span className="block">
                      {p.monthlyIn > 0
                        ? `${formatINR(p.monthlyIn)} a month going in`
                        : "Nothing going in yet"}
                    </span>
                    {p.monthlyGap > 0 ? (
                      <span className="block font-semibold text-amber-300">
                        Needs {formatINR(p.monthlyGap)} more a month
                      </span>
                    ) : (
                      <span className="block font-semibold text-hero-accent">
                        Enough for every goal
                      </span>
                    )}
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-hero-muted"
                    aria-hidden
                  />
                </Link>
              </li>
            )}
            {counts.length > 0 && (
              <li>
                <a
                  href="#your-goals"
                  aria-label={`${counts.map((c) => c.text).join(", ")}, see your goals`}
                  className="press tabular block"
                >
                  {counts.map((c, i) => (
                    <span key={c.text}>
                      {i > 0 && " · "}
                      <span
                        className={c.warn ? "font-semibold text-amber-300" : ""}
                      >
                        {c.text}
                      </span>
                    </span>
                  ))}
                </a>
              </li>
            )}
            {loans && <li className="tabular">{loans}</li>}
          </ul>
        )}
      </div>
    </section>
  );
}
