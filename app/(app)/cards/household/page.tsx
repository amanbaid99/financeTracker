import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { HouseholdView } from "@/components/household";
import { todayIST } from "@/lib/dates";
import { householdSummary } from "@/lib/household";
import { loadHousehold } from "@/lib/household-data";

export const metadata: Metadata = { title: "Household" };

/**
 * Household: where you and Mom stand, and what's spent on home (whoever
 * paid) by month and type.
 */
export default async function HouseholdPage() {
  const entries = await loadHousehold();
  const today = todayIST();
  return (
    <main className="page-wide space-y-4">
      <BackLink fallback="/cards" label="Status" />
      <h1 className="text-2xl font-semibold tracking-tight">Household</h1>
      <HouseholdView
        entries={entries}
        today={today}
        summary={householdSummary(entries, today)}
      />
    </main>
  );
}
