import { cn } from "@/lib/utils";

/** Tracker mark: a dark wallet with a card in the accent colour, like the app icon. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect x="2" y="5" width="28" height="23" rx="6" fill="#141416" />
      <rect
        x="5"
        y="7.5"
        width="22"
        height="11"
        rx="2.5"
        fill="var(--primary)"
      />
      <rect x="5" y="11" width="22" height="9" rx="2.5" fill="#f4f4f2" />
      <path
        d="M2 15.5h6.5c1.8 0 2.2-1.6 3.6-1.6h7.8c1.4 0 1.8 1.6 3.6 1.6H30V22a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6z"
        fill="#0b0b0c"
      />
      <rect
        x="6"
        y="23"
        width="6"
        height="1.6"
        rx="0.8"
        fill="var(--primary)"
      />
    </svg>
  );
}

/** `compact` hides the word below 1280px, for the laptop sidebar's icon rail. */
export function Logo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-semibold tracking-tight",
        className,
      )}
    >
      <LogoMark className="size-7" />
      <span className={cn("text-lg", compact && "hidden xl:inline")}>
        Tracker
      </span>
    </span>
  );
}
