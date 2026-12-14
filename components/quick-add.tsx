"use client";

import { useEffect } from "react";

/**
 * Event a page's quick buttons send to open something on that page (the +
 * menu was removed on 14 Dec 2026; `?do=...` links still work).
 */
export const QUICK_ACTION = "tracker:quick-action";

/** Runs `fn` when a quick button asks this page for `action`. */
export function useQuickAction(action: string, fn: () => void) {
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === action) fn();
    };
    window.addEventListener(QUICK_ACTION, on);
    return () => window.removeEventListener(QUICK_ACTION, on);
  }, [action, fn]);
}
