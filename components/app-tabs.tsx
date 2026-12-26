"use client";

import { Gauge, Gift, Target, Wallet } from "lucide-react";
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
  { href: "/cards", label: "Status", icon: Gauge, match: ["/cards"] },
  {
    href: "/goals",
    label: "Goals",
    icon: Target,
    match: ["/goals", "/import"],
    // Budget pages sit under /goals but have their own tab.
    not: BUDGET,
  },
  { href: "/goals/budget", label: "Budget", icon: Wallet, match: BUDGET },
  { href: "/wishlist", label: "Wishlist", icon: Gift, match: ["/wishlist"] },
];

/** Whether a tab is the current section. */
export function isActiveTab(tab: (typeof TABS)[number], path: string): boolean {
  const under = (m: string) => path === m || path.startsWith(`${m}/`);
  return tab.match.some(under) && !("not" in tab && tab.not?.some(under));
}

/** The main sections, as a tab bar fixed to the bottom of the screen. On a
 * laptop or desktop the sidebar (`SideNav`) takes its place. */
export function AppTabs() {
  const path = usePathname();
  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  // iPhone home-screen apps: after the keyboard or a share sheet closes,
  // iOS can keep the shorter layout height, so bottom: 0 sits mid-screen.
  // Measure the gap between the layout bottom and what's really visible, and
  // move the bars down by it (never up, so they don't ride on the keyboard).
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let frame = 0;
    const fix = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // Line the bar up with the bottom of what's really visible. iOS
        // can keep a shorter layout after the keyboard closes (move down),
        // and a home-screen app can lay the page out taller than the screen,
        // which hid the bar's bottom (owner, 26 Dec 2026: move up). Only the
        // height counts: offsetTop also moves while the page bounces. Never
        // up while typing, so the bar doesn't ride on the keyboard, and
        // never while zoomed.
        const zoomed = Math.abs(vv.scale - 1) > 0.01;
        const el = document.activeElement;
        const typing =
          !!el &&
          (el instanceof HTMLInputElement ||
            el instanceof HTMLTextAreaElement ||
            (el as HTMLElement).isContentEditable);
        // A home-screen app is never taller than the screen itself.
        const standalone =
          window.matchMedia("(display-mode: standalone)").matches ||
          (navigator as { standalone?: boolean }).standalone === true;
        const visible = standalone
          ? Math.min(vv.height, window.screen.height)
          : vv.height;
        const gap = zoomed ? 0 : Math.round(visible - window.innerHeight);
        const drop = gap > 0 ? gap : typing || gap < -160 ? 0 : gap;
        root.style.setProperty("--tabs-drop", `${drop}px`);
      });
    };
    let last = vv.height;
    const onResize = () => {
      const grew = vv.height - last > 100;
      last = vv.height;
      fix();
      if (!grew) return;
      // Also nudge the scroll so iOS lays the fixed bars out again.
      requestAnimationFrame(() => {
        const y = window.scrollY;
        window.scrollTo(window.scrollX, y + 1);
        window.scrollTo(window.scrollX, y);
        fix();
      });
    };
    const later = () => setTimeout(fix, 350);
    vv.addEventListener("resize", onResize);
    vv.addEventListener("scroll", fix);
    // Check again once a scroll settles, so a wrong drop never sticks.
    window.addEventListener("scrollend", fix);
    window.addEventListener("resize", fix);
    window.addEventListener("focusout", later);
    window.addEventListener("pageshow", fix);
    document.addEventListener("visibilitychange", fix);
    fix();
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", onResize);
      vv.removeEventListener("scroll", fix);
      window.removeEventListener("scrollend", fix);
      window.removeEventListener("resize", fix);
      window.removeEventListener("focusout", later);
      window.removeEventListener("pageshow", fix);
      document.removeEventListener("visibilitychange", fix);
    };
  }, []);
  // Keep viewport controls outside containers that can establish a fixed-position
  // containing block during page animations. Match server hydration before portalling.
  if (!mounted) return null;
  return createPortal(
    <>
      {/* A fade of the canvas behind the floating bar. */}
      <div
        aria-hidden
        className="tabs-fade pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[calc(6.5rem+env(safe-area-inset-bottom))] translate-y-(--tabs-drop,0px) lg:hidden"
      />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 translate-y-(--tabs-drop,0px) px-5 lg:hidden"
      >
        <ul className="mx-auto grid max-w-sm grid-cols-4 gap-1 rounded-full bg-nav p-2 shadow-[0_18px_40px_-16px_rgb(10_10_10/0.55)]">
          {TABS.map((t) => {
            const active = isActiveTab(t, path);
            return (
              <Fragment key={t.href}>
                <li>
                  <Link
                    href={t.href}
                    transitionTypes={["tab"]}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "press relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors focus-visible:outline-nav-foreground",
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
