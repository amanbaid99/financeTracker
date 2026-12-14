import { formatINR } from "@/lib/format";
import type { GoalHoldingGroup } from "@/lib/goal-holdings";

/**
 * Required a month next to what your own SIPs put in, so you know what to
 * set. Shown on every goal card, folded or not.
 */
export function RequiredLine({ group: g }: { group: GoalHoldingGroup }) {
  if (g.goal.loanState && g.goal.emisCloseFirst) return null;
  if (g.required === null)
    return (
      <p className="rounded-2xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        Add a date to this goal to see what it needs a month.
      </p>
    );
  const more = g.required - g.ownMonthly;
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-3 py-2"
      role="group"
      aria-label={`${g.goal.name} required a month`}
    >
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">Required a month</p>
        <p className="tabular text-base font-semibold">
          {formatINR(g.required)}
        </p>
      </div>
      <div className="min-w-0 text-right">
        <p className="tabular text-[11px] text-muted-foreground">
          Your SIPs {formatINR(g.ownMonthly)}
        </p>
        {more > 0 ? (
          <p className="tabular text-sm font-semibold text-warning">
            {formatINR(more)} more
          </p>
        ) : (
          <p className="text-sm font-semibold text-success">
            {more < 0 ? `${formatINR(-more)} extra` : "Covered"}
          </p>
        )}
      </div>
    </div>
  );
}
