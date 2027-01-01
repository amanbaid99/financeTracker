import { redirect } from "next/navigation";
import { ToastProvider } from "@/components/ui/toast";
import { signOut } from "@/lib/actions";
import { needsPrivacyConsent } from "@/lib/data";
import { isSplitMember } from "@/lib/splitter-data";

/**
 * A Splitter-only login (owner, 1 Jan 2027): just the shared ledger. No tab
 * bar, no side bar, no Settings. The database also keeps every other table
 * closed to this login.
 */
export default async function SplitterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [needsConsent, member] = await Promise.all([
    needsPrivacyConsent(),
    isSplitMember(),
  ]);
  if (needsConsent) redirect("/consent");
  if (!member) redirect("/split");
  return (
    <ToastProvider>
      <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+1rem)] lg:pt-8">
        {children}
        <form action={signOut} className="mt-8 text-center">
          <button
            type="submit"
            className="min-h-11 text-sm text-muted-foreground underline"
          >
            Sign out
          </button>
        </form>
      </div>
    </ToastProvider>
  );
}
