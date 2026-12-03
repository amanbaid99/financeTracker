import type { LucideIcon } from "lucide-react";
import Link from "next/link";

const CLASS =
  "press flex flex-col items-center gap-1.5 rounded-2xl py-1 text-xs font-medium";

function Circle({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="surface-card inline-flex size-14 items-center justify-center rounded-full border border-border/60 bg-card text-primary">
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

/** A round icon with a short label, for a page's quick action row. */
export function QuickButton({
  icon,
  text,
  label,
  onClick,
  href,
}: {
  icon: LucideIcon;
  text: string;
  label: string;
  onClick?: () => void;
  href?: string;
}) {
  if (href)
    return (
      <Link href={href} aria-label={label} className={CLASS}>
        <Circle icon={icon} />
        {text}
      </Link>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={CLASS}
    >
      <Circle icon={icon} />
      {text}
    </button>
  );
}
