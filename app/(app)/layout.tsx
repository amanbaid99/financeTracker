import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { AppTabs } from "@/components/app-tabs";
import { NavHistory } from "@/components/back-link";
import { ToastProvider } from "@/components/ui/toast";
import { Logo } from "@/components/logo";
import { SettingsLink } from "@/components/nav-pending";
import { SideNav } from "@/components/side-nav";
import { needsPrivacyConsent } from "@/lib/data";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const needsConsent = await needsPrivacyConsent();
  if (needsConsent) redirect("/consent");
  return (
    <ToastProvider>
      <SideNav />
      <div className="lg:pl-20 xl:pl-60">
        <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
          <div className="mx-auto flex h-12 w-full max-w-3xl items-center justify-between gap-2 px-4">
            <Link href="/cards" aria-label="Tracker home">
              <Logo />
            </Link>
            <div className="flex items-center gap-1">
              <SettingsLink />
            </div>
          </div>
        </header>
        {/* Laptops and desktops get more width. Pages marked page-wide use
          all of it (two columns); the rest stay at a comfortable reading width. */}
        <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-3 lg:max-w-6xl lg:px-8 lg:pb-12 lg:pt-8 lg:[&>*:not(.page-wide)]:mx-auto lg:[&>*:not(.page-wide)]:max-w-3xl">
          {/* Fades only on tab changes (links tagged "tab"); saves and
            refreshes update in place. */}
          <ViewTransition
            default="none"
            update={{ tab: "tab-fade", default: "none" }}
          >
            {children}
          </ViewTransition>
        </div>
      </div>
      <AppTabs />
      <Suspense fallback={null}>
        <NavHistory />
      </Suspense>
    </ToastProvider>
  );
}

// Background portfolio reviews may try a free model and a paid fallback.
export const maxDuration = 180;
