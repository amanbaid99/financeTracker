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
        "pointer-events-none absolute inset-x-3 top-0 h-0.5 overflow-hidden opacity-0",
        pending && "nav-pending",
      )}
    >
      <span className="nav-pending-bar block h-full w-1/2 rounded-full bg-primary" />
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
          "press flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors xl:flex-row xl:gap-3 xl:px-3 xl:py-2.5 xl:text-sm",
          active
            ? "bg-primary-soft text-primary"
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
      className="inline-flex size-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <SettingsIcon />
    </Link>
  );
}
