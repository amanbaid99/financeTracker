"use client";

import { CalendarDays, Coins, Plus, RefreshCw } from "lucide-react";
import { QUICK_ACTION } from "@/components/quick-add";
import { QuickButton } from "@/components/quick-button";

const fire = (action: string) => () =>
  window.dispatchEvent(new CustomEvent(QUICK_ACTION, { detail: action }));

/** Goals' quick actions, the same row as Status. */
export function GoalsActions({ canUpdate }: { canUpdate: boolean }) {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2">
      <QuickButton
        icon={Plus}
        text="New goal"
        label="Add a goal"
        href="/goals/new"
      />
      <QuickButton
        icon={Coins}
        text="Extra money"
        label="I have extra money"
        onClick={fire("extra")}
      />
      {canUpdate ? (
        <QuickButton
          icon={RefreshCw}
          text="Update"
          label="Update values"
          onClick={fire("update")}
        />
      ) : (
        <span />
      )}
      <QuickButton
        icon={CalendarDays}
        text="Budget"
        label="Open Budget"
        href="/goals/budget"
      />
    </nav>
  );
}
