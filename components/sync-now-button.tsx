"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { syncNow } from "@/lib/card-alert-key-actions";
import { syncResultText, unmatchedNote } from "@/lib/sync-now";
import { cn } from "@/lib/utils";

/**
 * Asks the Gmail script to check for card spends now, then refreshes the
 * page so outstanding amounts include them. Returns the button and its note
 * side by side: put it in a flex-wrap row and the note takes a line of its own.
 */
export function SyncNowButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);

  const run = () =>
    start(async () => {
      setNote(null);
      let res: Awaited<ReturnType<typeof syncNow>>;
      try {
        res = await syncNow();
      } catch {
        // The request itself failed: offline, or the app was updated while
        // this page was open.
        res = {
          ok: false,
          error: "Couldn't sync. Refresh the page and try again.",
        };
      }
      if (!res.ok) {
        setNote({ text: res.error, bad: true });
        return;
      }
      setNote({
        text: syncResultText(res.added) + unmatchedNote(res.unmatched),
        bad: false,
      });
      router.refresh();
    });

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11"
        disabled={pending}
        onClick={run}
      >
        <RefreshCw
          className={cn("size-4", pending && "animate-spin")}
          aria-hidden
        />
        {pending ? "Checking Gmail" : "Sync now"}
      </Button>
      <p
        role="status"
        className={cn(
          "order-last basis-full px-1 text-right text-sm",
          note?.bad ? "text-danger" : "text-muted-foreground",
          // While checking, the button's spinner says enough (owner).
          (!note || pending) && "sr-only",
        )}
      >
        {pending ? "Checking Gmail" : (note?.text ?? "")}
      </p>
    </>
  );
}
