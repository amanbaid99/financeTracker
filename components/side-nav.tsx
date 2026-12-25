"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActiveTab, TABS } from "@/components/app-tabs";
import { Logo } from "@/components/logo";
import { SettingsLink, TabPending } from "@/components/nav-pending";
import { cn } from "@/lib/utils";

/**
 * Pages inside a section, listed under it from 1280px where there's room.
 * On a phone they're opened from Status.
 */
const INSIDE: Record<string, { href: string; label: string }[]> = {
  "/cards": [
    { href: "/cards/spends", label: "Spending" },
    { href: "/cards/household", label: "Household" },
  ],
};

/**
 * The main sections on a laptop or desktop: a slim icon rail from 1024px,
 * with labels from 1280px. Phones use the bottom tab bar instead.
 */
export function SideNav() {
  const path = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col items-center gap-6 border-r border-border/60 bg-card/60 px-3 py-5 backdrop-blur-xl lg:flex xl:w-60 xl:items-stretch xl:px-4">
      <Link
        href="/cards"
        aria-label="Tracker home"
        className="flex h-10 items-center xl:px-2"
      >
        <Logo compact />
      </Link>
      <nav aria-label="Main" className="w-full">
        <ul className="space-y-1">
          {TABS.map((t) => {
            const inside = INSIDE[t.href] ?? [];
            const here = inside.some((p) => path.startsWith(p.href));
            const active = isActiveTab(t, path);
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  transitionTypes={["tab"]}
                  aria-current={active && !here ? "page" : undefined}
                  className={cn(
                    "press relative flex flex-col items-center gap-1 whitespace-nowrap rounded-xl px-1 py-2 text-[11px] font-medium transition-colors xl:flex-row xl:gap-3 xl:px-3 xl:py-2.5 xl:text-sm",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    // On a page inside, that page is the one marked.
                    here && "xl:bg-transparent xl:text-foreground",
                  )}
                >
                  <t.icon className="size-5 shrink-0" aria-hidden />
                  {t.label}
                  <TabPending />
                </Link>
                {inside.length > 0 && (
                  <ul className="mt-1 hidden space-y-1 xl:block">
                    {inside.map((p) => {
                      const on = path.startsWith(p.href);
                      return (
                        <li key={p.href}>
                          <Link
                            href={p.href}
                            aria-current={on ? "page" : undefined}
                            className={cn(
                              "press relative flex items-center rounded-xl py-2 pl-11 pr-3 text-sm transition-colors",
                              on
                                ? "bg-primary-soft font-medium text-primary"
                                : "text-muted-foreground hover:bg-muted hover:text-foreground",
                            )}
                          >
                            {p.label}
                            <TabPending />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto w-full">
        <SettingsLink
          withLabel
          active={path === "/settings" || path.startsWith("/settings/")}
        />
      </div>
    </aside>
  );
}
