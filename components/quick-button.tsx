import type { LucideIcon } from "lucide-react";
import Link from "next/link";

const CLASS =
  "press flex flex-col items-center gap-1.5 rounded-2xl py-1 text-xs font-medium";
// Laptop and desktop: a small labelled button in the page header.
const COMPACT =
  "press surface-card inline-flex min-h-10 items-center gap-2 rounded-full border border-border/60 bg-card px-4 text-sm font-medium hover:border-primary";

function Circle({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="surface-card inline-flex size-14 items-center justify-center rounded-full border border-border/60 bg-card text-primary">
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

/**
 * A round icon with a short label, for a page's quick action row. `compact`
 * is the same action as a small button for the page header on a laptop.
 */
export function QuickButton({
  icon: Icon,
  text,
  label,
  onClick,
  href,
  compact = false,
}: {
  icon: LucideIcon;
  text: string;
  label: string;
  onClick?: () => void;
  href?: string;
  compact?: boolean;
}) {
  const className = compact ? COMPACT : CLASS;
  const inner = compact ? (
    <>
      <Icon className="size-4 text-primary" aria-hidden />
      {text}
    </>
  ) : (
    <>
      <Circle icon={Icon} />
      {text}
    </>
  );
  if (href)
    return (
      <Link href={href} aria-label={label} className={className}>
        {inner}
      </Link>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={className}
    >
      {inner}
    </button>
  );
}
