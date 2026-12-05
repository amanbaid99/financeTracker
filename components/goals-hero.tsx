import { formatINRCompact, pct } from "@/lib/format";
import { goalsTotals } from "@/lib/goal-aim";
import type { TrackedGoal } from "@/lib/tracker";

/** The dark card on Goals: saved of target, a bar, then counts and loans. */
export function GoalsHero({ goals }: { goals: TrackedGoal[] }) {
  const t = goalsTotals(goals);
  const lines = [
    t.goals > 0 &&
      `${t.goals} ${t.goals === 1 ? "goal" : "goals"} · ${t.reached} reached`,
    t.loans > 0 &&
      `${formatINRCompact(t.loansLeft)} left on ${t.loans === 1 ? "your loan" : `${t.loans} loans`}`,
  ].filter(Boolean) as string[];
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
        {lines.length > 0 && (
          <ul className="mt-4 space-y-1 border-t border-white/10 pt-3 text-sm lg:mt-3 lg:border-t-0 lg:pt-0">
            {lines.map((l) => (
              <li key={l} className="tabular">
                {l}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
