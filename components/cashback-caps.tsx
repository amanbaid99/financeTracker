import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import { formatINR } from "@/lib/format";
import type { CashbackCap } from "@/lib/data";
import { cn } from "@/lib/utils";

/**
 * Status, under the summary: each card's 5% cashback cap this month, how
 * much is used and how much more you can spend before it's reached. Tap a
 * card for its full cashback page.
 */
export function CashbackCaps({
  cards,
}: {
  cards: { cardId: string; label: string; caps: CashbackCap[] }[];
}) {
  if (cards.length === 0) return null;
  const caps = cards.flatMap((c) => c.caps);
  const earned = caps.reduce((s, c) => s + c.earned, 0);
  const total = caps.reduce((s, c) => s + c.cap, 0);
  return (
    <section
      aria-labelledby="cashback-title"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4 lg:order-1 lg:col-span-2"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="cashback-title" className="font-semibold">
          5% cashback this month
        </h2>
        <p className="tabular hidden text-xs text-muted-foreground lg:block">
          {formatINR(earned)} of {formatINR(total)} earned
        </p>
      </div>
      {/* Laptop: each card is its own tile side by side, so the bars don't
          stretch across the whole page. */}
      <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
        {cards.map((c) => (
          <li key={c.cardId}>
            <Link
              href={`/cards/${c.cardId}/cashback`}
              className="press block h-full space-y-2 rounded-2xl lg:bg-muted/50 lg:p-4"
            >
              <p className="flex items-center justify-between text-sm font-medium">
                {c.label}
                <ChevronRight
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
              </p>
              {c.caps.map((cap) => (
                <div key={cap.label} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">{cap.label}</span>
                    {cap.full ? (
                      <span className="font-medium text-warning">
                        Cap reached
                      </span>
                    ) : (
                      <span className="tabular text-muted-foreground">
                        <span className="text-sm font-semibold text-foreground lg:text-base">
                          {formatINR(cap.earned)}
                        </span>{" "}
                        of {formatINR(cap.cap)}
                      </span>
                    )}
                  </div>
                  <Progress
                    value={(cap.earned / cap.cap) * 100}
                    tone={cap.full ? "warning" : "primary"}
                    className="h-1.5"
                    label={`${c.label}, ${cap.label} cashback used`}
                  />
                  <p
                    className={cn(
                      "tabular text-xs",
                      cap.full ? "text-warning" : "text-muted-foreground",
                    )}
                  >
                    {cap.full
                      ? "Use another card for this till month end."
                      : `${formatINR(cap.roomLeft)} more to spend before the cap`}
                  </p>
                </div>
              ))}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
