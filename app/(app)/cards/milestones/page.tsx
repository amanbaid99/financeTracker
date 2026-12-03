import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { CardMilestones } from "@/components/card-milestones";
import { loadCards, loadLoans } from "@/lib/data";
import { cardEmis } from "@/lib/loans";

export const metadata: Metadata = { title: "Card milestones" };

export default async function MilestonesPage() {
  const [{ cards, today }, loans] = await Promise.all([loadCards(), loadLoans()]);
  const withEmis = cards.map((c) => ({ ...c, emiPerBill: cardEmis(loans, c.id, today) }));
  return (
    <main className="space-y-4">
      <BackLink fallback="/cards" label="Status" />
      <CardMilestones cards={withEmis} today={today} />
    </main>
  );
}
