import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { AppTabs } from "@/components/app-tabs";
import { NavHistory } from "@/components/back-link";
import { ToastProvider } from "@/components/ui/toast";
import { DisclaimerFooter } from "@/components/disclaimer";
import { Logo } from "@/components/logo";
import { SettingsLink } from "@/components/nav-pending";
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
          <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur">
            <div className="mx-auto flex h-12 w-full max-w-3xl items-center justify-between gap-2 px-4">
              <Link href="/today" aria-label="Tracker home">
                <Logo />
              </Link>
              <div className="flex items-center gap-1">
                <SettingsLink />
              </div>
            </div>
          </header>
          <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-3">
            {/* Fades only on tab changes (links tagged "tab"); saves and
            refreshes update in place. */}
            <ViewTransition
              default="none"
              update={{ tab: "tab-fade", default: "none" }}
            >
              {children}
            </ViewTransition>
            <DisclaimerFooter />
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
