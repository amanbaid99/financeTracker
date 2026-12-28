"use client";

import { Gauge, Landmark, Target, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { TabPending } from "@/components/nav-pending";
import { cn } from "@/lib/utils";

const BUDGET = ["/goals/budget", "/goals/salary"];
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/** The main sections, shared by the phone tab bar and the laptop sidebar. */
export const TABS = [
  {
    id: "status",
    href: "/cards",
    label: "Status",
    icon: Gauge,
    match: ["/cards"],
  },
  // Second, right after Status (owner, 28 Dec 2026).
  {
    id: "budget",
    href: "/goals/budget",
    label: "Budget",
    icon: Wallet,
    match: BUDGET,
  },
  {
    id: "goals",
    href: "/goals",
    label: "Goals",
    icon: Target,
    match: ["/goals"],
    // Budget pages sit under /goals but have their own tab.
    not: BUDGET,
  },
  {
    id: "net-worth",
    href: "/net-worth",
    label: "Net worth",
    icon: Landmark,
    match: ["/net-worth", "/import"],
  },
];

const COLS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

/** Tabs that can be hidden in Settings (owner, 28 Dec 2026). */
export const HIDEABLE = ["goals", "net-worth"] as const;
export type HideableTab = (typeof HIDEABLE)[number];

/** The tabs to show, without the ones hidden in Settings. */
export function shownTabs(hidden: readonly string[]) {
  return TABS.filter((t) => !hidden.includes(t.id));
}

/** Whether a tab is the current section. */
export function isActiveTab(tab: (typeof TABS)[number], path: string): boolean {
  const under = (m: string) => path === m || path.startsWith(`${m}/`);
  return tab.match.some(under) && !("not" in tab && tab.not?.some(under));
}

/** The main sections, as a tab bar fixed to the bottom of the screen. On a
 * laptop or desktop the sidebar (`SideNav`) takes its place. */
export function AppTabs({ hidden = [] }: { hidden?: string[] }) {
  const path = usePathname();
  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  // iPhone home-screen apps: after the keyboard closes, iOS can keep the
  // shorter layout height, so bottom: 0 sits mid-screen. Then, and only
  // then, measure the gap between the layout bottom and what's really
  // visible and move the bar down by it, until the layout catches up.
  // Not at other times (owner, 26 Dec 2026): as the app opens, iOS briefly
  // reports the page a status bar shorter, and acting on that pushed the
  // bar off the bottom of the screen until the next scroll.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let frame = 0;
    // Set when the keyboard (or a share sheet) has just closed.
    let armed = false;
    const fix = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const zoomed = Math.abs(vv.scale - 1) > 0.01;
        // Only the height: offsetTop also moves while the page bounces.
        const gap = Math.round(vv.height - window.innerHeight);
        // Off again only once the layout matches what's visible. While
        // the keyboard is still open or sliding away the gap is negative:
        // stay ready (switching off then left the bar mid-screen, owner,
        // 26 Dec 2026).
        if (Math.abs(gap) <= 1) armed = false;
        if (!armed || zoomed || gap <= 1) {
          root.style.setProperty("--tabs-drop", "0px");
          return;
        }
        root.style.setProperty("--tabs-drop", `${gap}px`);
      });
    };
    let last = vv.height;
    const onResize = () => {
      const grew = vv.height - last > 100;
      last = vv.height;
      if (grew) armed = true;
      fix();
      if (!grew) return;
      // Also nudge the scroll so iOS lays the fixed bar out again.
      requestAnimationFrame(() => {
        const y = window.scrollY;
        window.scrollTo(window.scrollX, y + 1);
        window.scrollTo(window.scrollX, y);
        fix();
      });
    };
    const editable = (el: EventTarget | null) =>
      el instanceof HTMLInputElement ||
      el instanceof HTMLTextAreaElement ||
      (el instanceof HTMLElement && el.isContentEditable);
    // Ready from the moment typing starts: a sheet that closes on Save
    // removes its field, and iOS doesn't always say focus left it.
    const startTyping = (e: FocusEvent) => {
      if (editable(e.target)) armed = true;
    };
    const afterTyping = (e: FocusEvent) => {
      if (!editable(e.target)) return;
      armed = true;
      setTimeout(fix, 350);
      setTimeout(fix, 900);
    };
    vv.addEventListener("resize", onResize);
    window.addEventListener("scrollend", fix);
    window.addEventListener("resize", fix);
    window.addEventListener("pageshow", fix);
    document.addEventListener("visibilitychange", fix);
    window.addEventListener("focusin", startTyping);
    window.addEventListener("focusout", afterTyping);
    root.style.setProperty("--tabs-drop", "0px");
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", onResize);
      window.removeEventListener("scrollend", fix);
      window.removeEventListener("resize", fix);
      window.removeEventListener("pageshow", fix);
      document.removeEventListener("visibilitychange", fix);
      window.removeEventListener("focusin", startTyping);
      window.removeEventListener("focusout", afterTyping);
    };
  }, []);
  // Keep viewport controls outside containers that can establish a fixed-position
  // containing block during page animations. Match server hydration before portalling.
  if (!mounted) return null;
  const tabs = shownTabs(hidden);
  return createPortal(
    <>
      {/* Pinned flat to the bottom edge (owner, 26 Dec 2026): the floating
          bar was cut off at the bottom of the screen on the owner's phone. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 translate-y-(--tabs-drop,0px) border-t border-white/5 bg-nav px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 lg:hidden"
      >
        <ul className={cn("mx-auto grid max-w-sm gap-1", COLS[tabs.length])}>
          {tabs.map((t) => {
            const active = isActiveTab(t, path);
            return (
              <Fragment key={t.href}>
                <li>
                  <Link
                    href={t.href}
                    transitionTypes={["tab"]}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "press relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors focus-visible:outline-nav-foreground",
                      active
                        ? "bg-nav-foreground text-nav"
                        : "text-nav-muted hover:text-nav-foreground",
                    )}
                  >
                    <t.icon className="size-[22px]" aria-hidden />
                    {t.label}
                    <TabPending />
                  </Link>
                </li>
              </Fragment>
            );
          })}
        </ul>
      </nav>
    </>,
    document.body,
  );
}
