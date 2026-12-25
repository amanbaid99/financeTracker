"use client";

import { Settings } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/**
 * A sliding strip along the bottom of a tab while its page loads. It fades in
 * only after a short delay, so quick switches don't flash. Always rendered,
 * so it never shifts the layout.
 */
export function TabPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-6 bottom-1.5 h-0.5 overflow-hidden rounded-full opacity-0",
        pending && "nav-pending",
      )}
    >
      <span className="nav-pending-bar block h-full w-1/2 rounded-full bg-signature" />
    </span>
  );
}

function SettingsIcon() {
  const { pending } = useLinkStatus();
  return (
    <>
      <Settings
        className={cn("size-5", pending && "nav-pending-spin")}
        aria-hidden
      />
      {pending && <span className="sr-only">Loading</span>}
    </>
  );
}

/**
 * The header's settings button; the gear spins while Settings loads.
 * `withLabel` is the laptop sidebar's version, with the word from 1280px.
 */
export function SettingsLink({
  withLabel = false,
  active = false,
}: {
  withLabel?: boolean;
  active?: boolean;
}) {
  if (withLabel)
    return (
      <Link
        href="/settings"
        transitionTypes={["tab"]}
        aria-label="Settings"
        aria-current={active ? "page" : undefined}
        className={cn(
          "press flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[11px] font-semibold transition-colors xl:flex-row xl:gap-3 xl:rounded-full xl:px-3 xl:py-2.5 xl:text-sm",
          active
            ? "bg-foreground text-background"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <SettingsIcon />
        <span className="hidden xl:inline">Settings</span>
      </Link>
    );
  return (
    <Link
      href="/settings"
      transitionTypes={["tab"]}
      aria-label="Settings"
      className="press inline-flex size-11 items-center justify-center rounded-full bg-card text-foreground shadow-[0_1px_0_var(--border)] hover:bg-muted"
    >
      <SettingsIcon />
    </Link>
  );
}
