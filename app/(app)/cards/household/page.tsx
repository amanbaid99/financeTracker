import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { HouseholdView } from "@/components/household";
import { todayIST } from "@/lib/dates";
import { householdSummary } from "@/lib/household";
import { loadHousehold, loadHouseholdCard } from "@/lib/household-data";

export const metadata: Metadata = { title: "Household" };

/**
 * Household: where you and Mom stand, and what's spent on home (whoever
 * paid) by month and type.
 */
export default async function HouseholdPage() {
  const [entries, homeCard] = await Promise.all([
    loadHousehold(),
    loadHouseholdCard(),
  ]);
  const today = todayIST();
  return (
    <main className="page-wide space-y-4">
      <BackLink fallback="/cards" label="Status" />
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">Household</h1>
      <HouseholdView
        entries={entries}
        today={today}
        summary={householdSummary(entries, today)}
        homeCard={homeCard}
      />
    </main>
  );
}
