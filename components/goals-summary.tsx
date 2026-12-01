import { CalendarClock } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { TrackedGoal } from "@/lib/tracker";

/** Top of Goals: what's saved across your goals, and what goes in a month. */
export function GoalsSummary({ goals }: { goals: TrackedGoal[] }) {
  const active = goals.filter((g) => !g.completed);
  if (!active.length) return null;
  const saved = active.reduce((s, g) => s + g.current, 0);
  // Your Budget SIPs when you've planned them, otherwise the SIPs on holdings.
  const planned = active.some((g) => g.plannedMonthly !== undefined);
  const monthly = active.reduce(
    (s, g) => s + (planned ? (g.plannedMonthly ?? 0) : g.monthlySip),
    0,
  );
  return (
    <section aria-label="Goals summary" className="hero-card rounded-[28px] p-5">
      <p className="text-sm text-hero-muted">
        Saved across {active.length} {active.length === 1 ? "goal" : "goals"}
      </p>
      <p className="tabular mt-1 break-words text-[2.5rem] font-semibold leading-none tracking-tight">
        {formatINR(Math.round(saved))}
      </p>
      {monthly > 0 && (
        <p className="tabular mt-3 inline-flex items-center gap-1.5 rounded-full bg-hero-chip px-3 py-1 text-xs font-medium">
          <CalendarClock className="size-3.5 text-hero-accent" aria-hidden />
          {formatINR(monthly)} a month going in
        </p>
      )}
    </section>
  );
}
