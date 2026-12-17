"use client";

import { FileUp, Plus, RefreshCw } from "lucide-react";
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
        compact ? "flex gap-2" : "grid grid-cols-3 gap-2",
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
      {canUpdate ? (
        <QuickButton
          compact={compact}
          icon={RefreshCw}
          text="Update values"
          label="Update values"
          onClick={fire("update")}
        />
      ) : compact ? null : (
        <span />
      )}
      <QuickButton
        compact={compact}
        icon={FileUp}
        text="Import"
        label="Import statement"
        href="/import"
      />
    </nav>
  );
}
