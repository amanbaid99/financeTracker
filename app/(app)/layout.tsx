import { redirect } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { AppTabs } from "@/components/app-tabs";
import { AutoSync } from "@/components/auto-sync";
import { NavHistory } from "@/components/back-link";
import { ToastProvider } from "@/components/ui/toast";
import { SettingsLink } from "@/components/nav-pending";
import { SideNav } from "@/components/side-nav";
import { needsPrivacyConsent, requireUser } from "@/lib/data";
import { isSplitMember } from "@/lib/splitter-data";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [needsConsent, { supabase, user }, member] = await Promise.all([
    needsPrivacyConsent(),
    requireUser(),
    isSplitMember(),
  ]);
  if (needsConsent) redirect("/consent");
  // A Splitter-only login sees the shared ledger and nothing else.
  if (member) redirect("/shared");
  // Sync on open only once the Gmail script's web app link is saved.
  const script = await supabase
    .from("card_alert_keys")
    .select("script_url")
    .eq("user_id", user.id)
    .maybeSingle();
  return (
    <ToastProvider>
      <SideNav />
      <div className="lg:pl-20 xl:pl-60">
        {/* Phone: no logo bar (the home screen icon already says Tracker).
          A strip behind the status bar keeps scrolled content off the clock. */}
        <div
          aria-hidden
          className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-background/90 backdrop-blur lg:hidden"
        />
        {/* Laptops and desktops get more width. Pages marked page-wide use
          all of it (two columns); the rest stay at a comfortable reading
          width. Both start at the same left edge, so titles don't jump when
          you move between pages (owner, 25 Dec 2026). */}
        <div className="relative mx-auto w-full max-w-3xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+1rem)] lg:max-w-6xl lg:px-8 lg:pb-12 lg:pt-8 lg:[&>*:not(.page-wide)]:max-w-3xl">
          {/* Phone: Settings sits level with the page title. */}
          <div className="absolute right-2 top-[calc(env(safe-area-inset-top)+0.625rem)] z-10 lg:hidden">
            <SettingsLink />
          </div>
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
      {script.data?.script_url && <AutoSync />}
      <Suspense fallback={null}>
        <NavHistory />
      </Suspense>
    </ToastProvider>
  );
}

// Background portfolio reviews may try a free model and a paid fallback.
export const maxDuration = 180;
