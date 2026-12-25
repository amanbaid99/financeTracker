import { CreditCard } from "lucide-react";
import Link from "next/link";
import { cardColor, cardFaceStyle } from "@/lib/card-colors";
import type { Card } from "@/lib/cards";
import { formatINR, updatedWhen } from "@/lib/format";
import { cn } from "@/lib/utils";

export const nth = (d: number) =>
  `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;

/** "Bill on 20th · Due on 8th", or a nudge to add the days. */
export function cardDays(c: Card) {
  return c.statementDay || c.dueDay
    ? [
        c.statementDay && `Bill on ${nth(c.statementDay)}`,
        c.dueDay && `Due on ${nth(c.dueDay)}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "Add bill and due days";
}

/**
 * A card in its colour: this month's unpaid bill with its bill and due days
 * below it (red once an unpaid bill is due), and the outstanding with its
 * updated date at the bottom. Links to the card's page unless `link` is false.
 */
export function CardFace({
  card,
  index,
  unpaid,
  due,
  today,
  link = true,
}: {
  card: Card;
  index: number;
  unpaid: number;
  due: string | null;
  today: string;
  link?: boolean;
}) {
  const late = unpaid > 0 && !!due && due <= today;
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-words text-base font-semibold">
          {card.label}
        </span>
        <CreditCard className="size-6 shrink-0 opacity-80" aria-hidden />
      </span>
      <span className="block">
        {unpaid > 0 ? (
          <span className="tabular block text-2xl font-semibold leading-tight">
            {formatINR(unpaid)}
          </span>
        ) : (
          <span className="block text-sm font-medium text-white/85">
            No bill to pay
          </span>
        )}
        {/* The due day sits under the bill, so it turns red once an unpaid bill is due. */}
        <span
          className={cn(
            "mt-0.5 block text-[11px]",
            late ? "font-semibold text-red-200" : "text-white/75",
          )}
        >
          {cardDays(card)}
        </span>
      </span>
      {card.outstanding != null && (
        <span className="tabular block text-xs text-white/75">
          Outstanding {formatINR(card.outstanding)}
          {/* The last change, typed or from an alert email. */}
          {card.outstandingOn &&
            ` · Updated ${updatedWhen(card.outstandingOn, card.outstandingAt, today, true)}`}
        </span>
      )}
    </>
  );
  const className =
    "press flex aspect-[1.62] w-full flex-col justify-between rounded-3xl p-4 text-white shadow-lg";
  const style = cardFaceStyle(cardColor(card.color, index));
  return link ? (
    <Link
      href={`/cards/${card.id}`}
      aria-label={`Open ${card.label}`}
      // Two wide faces a row on a small laptop: shorter, so they stay card-like.
      className={cn(className, "lg:max-xl:aspect-[2.4]")}
      style={style}
    >
      {body}
    </Link>
  ) : (
    <div className={className} style={style}>
      {body}
    </div>
  );
}
