import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/data";
import type { EntryKind, HouseholdEntry } from "@/lib/household";

/** Every household log, oldest first. Empty until the table exists. */
export const loadHousehold = cache(async (): Promise<HouseholdEntry[]> => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("household_entries")
    .select("id,kind,amount,on_date,category,note,counts,created_at")
    .eq("user_id", user.id)
    .order("on_date")
    .order("created_at");
  // Until the household migration reaches the hosted database.
  if (error?.code === "42P01" || error?.code === "PGRST205") return [];
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind as EntryKind,
    amount: r.amount,
    date: r.on_date,
    category: r.category,
    note: r.note,
    counts: r.counts,
  }));
});
