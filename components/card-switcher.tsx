import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

type Target = { id: string; label: string };

/**
 * Previous and next card, one tap each, wrapping round at the ends.
 * Replaces the history entry so Back still goes to Status.
 */
export function CardSwitcher({
  prev,
  next,
  position,
  total,
}: {
  prev: Target;
  next: Target;
  position: number;
  total: number;
}) {
  const button =
    "press inline-flex size-11 items-center justify-center rounded-full border border-border/60 bg-card text-foreground";
  return (
    <nav aria-label="Switch card" className="flex items-center gap-2">
      <Link
        href={`/cards/${prev.id}`}
        replace
        className={button}
        aria-label={`Previous card, ${prev.label}`}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </Link>
      <span className="tabular text-xs text-muted-foreground">
        {position} of {total}
      </span>
      <Link
        href={`/cards/${next.id}`}
        replace
        className={button}
        aria-label={`Next card, ${next.label}`}
      >
        <ChevronRight className="size-5" aria-hidden />
      </Link>
    </nav>
  );
}
