import { CreditCard } from "lucide-react";
import Link from "next/link";
import { cardColor, cardFaceStyle } from "@/lib/card-colors";
import type { Card } from "@/lib/cards";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export const nth = (d: number) =>
  `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;
const shortDate = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");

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
 * A card in its colour: this month's unpaid bill and due date, its days and
 * the outstanding you typed. Links to the card's page unless `link` is false.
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
  const late = !!due && due <= today;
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
          <>
            <span className="tabular block text-2xl font-semibold leading-tight">
              {formatINR(unpaid)}
            </span>
            <span
              className={cn(
                "block text-xs",
                late ? "font-semibold text-red-200" : "text-white/75",
              )}
            >
              {due
                ? due < today
                  ? `Bill overdue, was due ${shortDate(due)}`
                  : due === today
                    ? "Bill due today"
                    : `Bill due ${shortDate(due)}`
                : "Bill to pay"}
            </span>
          </>
        ) : (
          <span className="block text-sm font-medium text-white/85">
            No bill to pay
          </span>
        )}
      </span>
      <span className="flex items-end justify-between gap-2 text-[11px] text-white/75">
        <span className="min-w-0">{cardDays(card)}</span>
        {card.outstanding != null && (
          <span className="tabular shrink-0 text-right">
            Outstanding {formatINR(card.outstanding)}
            {/* The last change, typed or from an alert email. */}
            {card.outstandingOn && (
              <span className="block text-[10px] text-white/60">
                Updated {shortDate(card.outstandingOn)}
              </span>
            )}
          </span>
        )}
      </span>
    </>
  );
  const className =
    "press flex aspect-[1.62] w-full flex-col justify-between rounded-3xl p-4 text-white shadow-lg";
  const style = cardFaceStyle(cardColor(card.color, index));
  return link ? (
    <Link
      href={`/cards/${card.id}`}
      aria-label={`Open ${card.label}`}
      className={className}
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
