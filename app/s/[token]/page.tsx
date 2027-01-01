import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SplitterView } from "@/components/splitter-view";
import { ToastProvider } from "@/components/ui/toast";
import { loadLinkLedger } from "@/lib/splitter-data";

type Props = { params: Promise<{ token: string }> };

/**
 * A Splitter share link (owner, 1 Jan 2027): one ledger, no login. Its own
 * home screen settings, so the icon opens this page, not the app.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  return {
    title: "Splitter",
    manifest: `/s/${token}/manifest`,
    appleWebApp: { capable: true, title: "Splitter" },
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function SharedLinkPage({ params }: Props) {
  const { token } = await params;
  const data = await loadLinkLedger(token);
  if (!data) notFound();
  return (
    <ToastProvider>
      <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+1rem)] lg:pt-8">
        <SplitterView data={data} />
      </div>
    </ToastProvider>
  );
}
