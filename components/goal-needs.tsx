import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { GoalIcon } from "@/components/goal-icon";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface GoalNeed {
  id: string;
  name: string;
  type: string;
  /** Required a month from your own saving. */
  required: number;
  /** Your own SIPs on this goal a month. */
  ownMonthly: number;
}

/**
 * Budget's view of the same numbers as the goal cards on Goals: what each
 * goal needs a month beside what your SIPs put in, and the total against
 * Save and invest. Tapping a goal opens it on Goals to change its SIPs.
 */
export function GoalNeeds({
  needs,
  save,
  onUseTotal,
}: {
  needs: GoalNeed[];
  save: number;
  /** Opens the Save and invest sheet filled with the total. */
  onUseTotal: (total: number) => void;
}) {
  if (!needs.length) return null;
  const total = needs.reduce((s, n) => s + n.required, 0);
  const sips = needs.reduce((s, n) => s + n.ownMonthly, 0);
  const short = total - save;
  return (
    <section aria-labelledby="needs-title" className="space-y-2 lg:col-span-2">
      <div className="flex items-baseline justify-between">
        <h2 id="needs-title" className="text-lg font-semibold">
          What your goals need
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {formatINR(total)} a month
        </span>
      </div>
      <div className="rounded-2xl border bg-card">
        <div className="grid grid-cols-3 gap-2 border-b p-4">
          <Stat label="Goals need" value={total} />
          <Stat label="Your SIPs" value={sips} />
          <Stat label="Save and invest" value={save} />
        </div>
        <div className="border-b px-4 py-3 text-sm">
          {short > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-warning">
                Save and invest is {formatINR(short)} short of what your goals
                need.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onUseTotal(total)}
              >
                Set to {formatINR(total)}
              </Button>
            </div>
          ) : (
            <p className="text-success">
              Save and invest covers what your goals need.
            </p>
          )}
        </div>
        <ul className="divide-y px-4" aria-label="What each goal needs">
          {needs.map((n) => {
            const more = n.required - n.ownMonthly;
            return (
              <li key={n.id}>
                <Link
                  href={`/goals?open=${n.id}`}
                  aria-label={`${n.name}: needs ${formatINR(n.required)} a month`}
                  className="press flex items-center gap-3 py-3"
                >
                  <GoalIcon
                    type={n.type}
                    tinted
                    className="size-9 rounded-xl"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-medium">
                      {n.name}
                    </span>
                    <span className="tabular block text-xs text-muted-foreground">
                      Your SIPs {formatINR(n.ownMonthly)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="tabular block text-sm font-semibold">
                      {formatINR(n.required)}
                    </span>
                    <span
                      className={cn(
                        "tabular block text-xs font-medium",
                        more > 0 ? "text-warning" : "text-success",
                      )}
                    >
                      {more > 0
                        ? `${formatINR(more)} more`
                        : more < 0
                          ? `${formatINR(-more)} extra`
                          : "Covered"}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="tabular truncate text-sm font-semibold">
        {formatINR(value)}
      </p>
    </div>
  );
}
