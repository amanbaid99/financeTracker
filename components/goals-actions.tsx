"use client";

import { CalendarDays, Coins, Plus, RefreshCw } from "lucide-react";
import { QUICK_ACTION } from "@/components/quick-add";
import { QuickButton } from "@/components/quick-button";
import { cn } from "@/lib/utils";

const fire = (action: string) => () =>
  window.dispatchEvent(new CustomEvent(QUICK_ACTION, { detail: action }));

/**
 * Goals' quick actions, the same row as Status. `compact` is the laptop
 * version: small buttons beside the page title.
 */
export function GoalsActions({
  canUpdate,
  compact = false,
  className,
}: {
  canUpdate: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <nav
      aria-label="Quick actions"
      className={cn(
        compact ? "flex gap-2" : "grid grid-cols-4 gap-2",
        className,
      )}
    >
      <QuickButton
        compact={compact}
        icon={Plus}
        text="New goal"
        label="Add a goal"
        href="/goals/new"
      />
      <QuickButton
        compact={compact}
        icon={Coins}
        text="Extra money"
        label="I have extra money"
        onClick={fire("extra")}
      />
      {canUpdate ? (
        <QuickButton
          compact={compact}
          icon={RefreshCw}
          text="Update"
          label="Update values"
          onClick={fire("update")}
        />
      ) : compact ? null : (
        <span />
      )}
      <QuickButton
        compact={compact}
        icon={CalendarDays}
        text="Budget"
        label="Open Budget"
        href="/goals/budget"
      />
    </nav>
  );
}
