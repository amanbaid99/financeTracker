"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useToast } from "@/components/ui/toast";
import { syncResultText } from "@/lib/sync-now";

/** Asks again at most this often from one open app; the server keeps the 15 minutes. */
const CLIENT_GAP_MS = 60_000;
let lastAsked = 0;

/**
 * Sync on open: when the app opens or comes back to the front, ask the
 * server to sync with Gmail. The server skips it if any sync ran in the last
 * 15 minutes. Quiet unless something new came in; Sync now shows errors.
 */
export function AutoSync() {
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    let alive = true;
    const run = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      if (Date.now() - lastAsked < CLIENT_GAP_MS) return;
      lastAsked = Date.now();
      try {
        const res = await fetch("/sync/auto", {
          method: "POST",
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; added?: number };
        if (!alive || !data.ok) return;
        if (typeof data.added === "number" && data.added > 0) {
          toast({ text: syncResultText(data.added), tone: "success" });
          router.refresh();
        }
      } catch {
        // Offline or the app was closed mid-way: the next open tries again.
      }
    };
    run();
    document.addEventListener("visibilitychange", run);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", run);
    };
  }, [router, toast]);

  return null;
}
