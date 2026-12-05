"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActiveTab, TABS } from "@/components/app-tabs";
import { Logo } from "@/components/logo";
import { SettingsLink, TabPending } from "@/components/nav-pending";
import { QuickAdd } from "@/components/quick-add";
import { cn } from "@/lib/utils";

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
      <QuickAdd variant="side" />
      <nav aria-label="Main" className="w-full">
        <ul className="space-y-1">
          {TABS.map((t) => {
            const active = isActiveTab(t, path);
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  transitionTypes={["tab"]}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "press relative flex flex-col items-center gap-1 whitespace-nowrap rounded-xl px-1 py-2 text-[11px] font-medium transition-colors xl:flex-row xl:gap-3 xl:px-3 xl:py-2.5 xl:text-sm",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <t.icon className="size-5 shrink-0" aria-hidden />
                  {t.label}
                  <TabPending />
                </Link>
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
