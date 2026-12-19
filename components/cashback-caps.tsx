import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import { formatINR } from "@/lib/format";
import type { CashbackCap } from "@/lib/data";
import { cn } from "@/lib/utils";

/**
 * Status, under the summary: each cashback card's monthly caps and how much
 * is used, so you know which card to use. Tap a card for its full page.
 */
export function CashbackCaps({
  cards,
}: {
  cards: { cardId: string; label: string; caps: CashbackCap[] }[];
}) {
  if (cards.length === 0) return null;
  return (
    <section
      aria-labelledby="cashback-title"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4 lg:order-1 lg:col-span-2"
    >
      <h2 id="cashback-title" className="font-semibold">
        Cashback this month
      </h2>
      <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-x-6 lg:space-y-0">
        {cards.map((c) => (
          <li key={c.cardId}>
            <Link
              href={`/cards/${c.cardId}/cashback`}
              className="press block space-y-2 rounded-2xl"
            >
              <p className="text-sm font-medium">{c.label}</p>
              {c.caps.map((cap) => (
                <div key={cap.label} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">{cap.label}</span>
                    <span
                      className={cn(
                        "tabular",
                        cap.full && "font-medium text-warning",
                      )}
                    >
                      {cap.full
                        ? "Cap reached"
                        : `${formatINR(cap.earned)} of ${formatINR(cap.cap)}`}
                    </span>
                  </div>
                  <Progress
                    value={(cap.earned / cap.cap) * 100}
                    tone={cap.full ? "warning" : "primary"}
                    className="h-1.5"
                    label={`${c.label}, ${cap.label} cashback used`}
                  />
                </div>
              ))}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
