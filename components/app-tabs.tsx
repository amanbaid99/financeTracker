"use client";

import { CreditCard, PieChart, Target, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { hasQuickActions, QuickAdd } from "@/components/quick-add";
import { TabPending } from "@/components/nav-pending";
import { cn } from "@/lib/utils";

const BUDGET = ["/goals/budget", "/goals/salary"];
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/** The main sections, shared by the phone tab bar and the laptop sidebar. */
export const TABS = [
  { href: "/cards", label: "Status", icon: CreditCard, match: ["/cards"] },
  {
    href: "/goals",
    label: "Goals",
    icon: Target,
    match: ["/goals", "/import"],
    // Budget pages sit under /goals but have their own tab.
    not: BUDGET,
  },
  { href: "/assets", label: "Net worth", icon: PieChart, match: ["/assets"] },
  { href: "/goals/budget", label: "Budget", icon: Wallet, match: BUDGET },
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
  const showAdd = hasQuickActions(path);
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
        const gap = Math.round(vv.height + vv.offsetTop - window.innerHeight);
        root.style.setProperty("--tabs-drop", `${Math.max(0, gap)}px`);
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
    window.addEventListener("resize", fix);
    window.addEventListener("focusout", later);
    window.addEventListener("pageshow", fix);
    document.addEventListener("visibilitychange", fix);
    fix();
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", onResize);
      vv.removeEventListener("scroll", fix);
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
      {showAdd && (
        <div className="fixed z-30 right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] translate-y-(--tabs-drop,0px) lg:hidden">
          <QuickAdd />
        </div>
      )}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 translate-y-(--tabs-drop,0px) border-t lg:hidden border-border/60 bg-card/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
      >
        <ul className={cn("mx-auto grid max-w-3xl", "grid-cols-4")}>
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
                      "press relative flex flex-col items-center gap-0.5 pb-2 pt-2 text-[11px] font-medium",
                      active
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-7 w-14 items-center justify-center rounded-full transition-colors",
                        active && "bg-primary-soft",
                      )}
                    >
                      <t.icon className="size-5" aria-hidden />
                    </span>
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
