import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { LoungePage } from "@/components/card-lounges";
import { loadCards } from "@/lib/data";

export const metadata: Metadata = { title: "Lounges" };

/** One card's lounge visits: free visits by type, and every visit logged. */
export default async function CardLoungesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { cards, today }] = await Promise.all([params, loadCards()]);
  const card = cards.find((c) => c.id === id);
  if (!card) notFound();
  return (
    <main className="page-wide space-y-4">
      <BackLink fallback={`/cards/${id}`} label="Card" />
      <LoungePage card={card} today={today} />
    </main>
  );
}
