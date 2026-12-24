"use client";

import { Plus, RefreshCw } from "lucide-react";
import { QUICK_ACTION } from "@/components/quick-add";
import { Button } from "@/components/ui/button";

const fire = (action: string) => () =>
  window.dispatchEvent(new CustomEvent(QUICK_ACTION, { detail: action }));

/**
 * What you own's heading buttons (owner, 24 Dec 2026): Update (type new
 * values, or import a statement from the same sheet) and Add.
 */
export function OwnActions({ canUpdate }: { canUpdate: boolean }) {
  return (
    <span className="flex items-center">
      {canUpdate && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-h-11"
          aria-label="Update values"
          onClick={fire("update")}
        >
          <RefreshCw className="size-4" aria-hidden />
          Update
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11"
        aria-label="Add an investment or saving"
        onClick={fire("add")}
      >
        <Plus className="size-4" aria-hidden />
        Add
      </Button>
    </span>
  );
}
