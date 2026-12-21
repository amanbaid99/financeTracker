import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { WishlistItems } from "@/components/on-my-mind";
import { todayIST } from "@/lib/dates";
import { wishlistSummary } from "@/lib/mind";
import { loadMind, loadPersonal } from "@/lib/mind-data";

export const metadata: Metadata = { title: "Wishlist" };

/**
 * Things you want (owner, 20 Dec 2026): a few plain sentences about them on
 * top, worked out from the list, Personal and goals made (no AI), then the
 * list. On my mind was removed from Goals (owner, 21 Dec 2026).
 */
export default async function WishlistPage() {
  const [items, personal] = await Promise.all([loadMind(), loadPersonal()]);
  const summary = wishlistSummary(items, personal, todayIST());
  return (
    <main className="space-y-5 lg:max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Wishlist</h1>
      <section
        aria-label="About your wishlist"
        className="flex gap-3 rounded-3xl border border-primary/30 bg-primary/5 p-4"
      >
        <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p className="text-sm leading-relaxed">{summary.join(" ")}</p>
      </section>
      <WishlistItems items={items} personal={personal} />
    </main>
  );
}
