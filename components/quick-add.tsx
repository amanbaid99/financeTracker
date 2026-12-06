"use client";

import {
  ArrowUpRight,
  CalendarDays,
  Landmark,
  Coins,
  FileUp,
  HandCoins,
  Plus,
  Receipt,
  RefreshCw,
  Target,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Sheet } from "@/components/sheet";

/** Event sent when a + action targets the page you're already on. */
export const QUICK_ACTION = "tracker:quick-action";

/** Runs `fn` when the + menu asks this page for `action`. */
export function useQuickAction(action: string, fn: () => void) {
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === action) fn();
    };
    window.addEventListener(QUICK_ACTION, on);
    return () => window.removeEventListener(QUICK_ACTION, on);
  }, [action, fn]);
}

const ACTIONS = [
  {
    href: "/cards?do=bank",
    label: "Update bank balance",
    hint: "What's in the bank today",
    icon: Landmark,
  },
  {
    href: "/assets/withdraw",
    label: "Plan a withdrawal",
    hint: "See which holdings you could use and the effect on goals",
    icon: Wallet,
  },
  {
    href: "/goals/budget",
    label: "Budget",
    hint: "Salary, fixed costs and Save and invest",
    icon: CalendarDays,
  },
  {
    href: "/goals?do=extra",
    label: "I have extra money",
    hint: "See which goal needs it next",
    icon: Coins,
  },
  {
    href: "/goals/new",
    label: "New goal",
    hint: "Something to save for, or a loan to close",
    icon: Target,
  },
  {
    href: "/goals?do=update",
    label: "Update amounts",
    hint: "New amounts for your investments",
    icon: RefreshCw,
  },
  {
    href: "/import",
    label: "Import statement",
    hint: "Update every fund from a CAS",
    icon: FileUp,
  },
  {
    href: "/cards?do=bill",
    label: "Add a card bill",
    hint: "Shows under Debit until paid",
    icon: Receipt,
  },
  {
    href: "/cards?do=to_pay",
    label: "Something to pay",
    hint: "Rent or money you owe, under Debit",
    icon: ArrowUpRight,
  },
  {
    href: "/cards?do=credit",
    label: "Money owed to you",
    hint: "A refund or a loan back, under Credit",
    icon: HandCoins,
  },
];

/** Where an action goes from this page: updates stay on Portfolio, and Import comes back to it. */
function hrefFor(href: string, path: string): string {
  if (path !== "/assets" && path !== "/cards") return href;
  if (href === "/goals?do=update") return "/assets?do=update";
  if (href === "/import") return "/import?from=portfolio";
  return href;
}

export function hasQuickActions(path: string): boolean {
  return !["/ask", "/settings", "/goals/new", "/import"].some((prefix) =>
    path.startsWith(prefix),
  );
}

/**
 * One docked action for adding and updating, without covering page content.
 * `side` is the laptop sidebar's labelled button, shown on every page.
 */
export function QuickAdd({ variant = "fab" }: { variant?: "fab" | "side" }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const actions =
    path === "/assets"
      ? [
          {
            href: "/assets?do=add",
            label: "Add an investment or saving",
            hint: "Track something you hold",
            icon: Wallet,
          },
          ...ACTIONS,
        ]
      : ACTIONS;
  const close = useCallback(() => setOpen(false), []);
  if (variant === "fab" && !hasQuickActions(path)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
        aria-label="Add or update"
        className={
          variant === "side"
            ? "press inline-flex size-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-md shadow-primary/25 hover:brightness-110 xl:w-full"
            : "press inline-flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background hover:brightness-110"
        }
      >
        <Plus
          className={variant === "side" ? "size-5" : "size-6"}
          aria-hidden
        />
        {variant === "side" && (
          <span className="hidden xl:inline">Add or update</span>
        )}
      </button>
      {open && (
        <Sheet title="What would you like to do?" onClose={close}>
          <p className="mb-3 text-sm text-muted-foreground">
            Your everyday shortcuts
          </p>
          <ul className="grid grid-cols-2 gap-2">
            {actions.map((a) => (
              <li key={a.href}>
                <Link
                  href={hrefFor(a.href, path)}
                  transitionTypes={["tab"]}
                  onClick={(e) => {
                    close();
                    // Already on that page: open it in place, keeping what's open.
                    const href = hrefFor(a.href, path);
                    const [to, query] = href.split("?");
                    const action = new URLSearchParams(query).get("do");
                    if (action && to === path) {
                      e.preventDefault();
                      window.dispatchEvent(
                        new CustomEvent(QUICK_ACTION, { detail: action }),
                      );
                    }
                  }}
                  className="press flex h-full flex-col gap-2 rounded-xl border bg-card p-3 hover:border-primary"
                >
                  <span
                    className="inline-flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary"
                    aria-hidden
                  >
                    <a.icon className="size-4" />
                  </span>
                  <span className="text-sm font-medium leading-tight">
                    {a.label}
                  </span>
                  <span className="text-xs leading-snug text-muted-foreground">
                    {a.hint}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
