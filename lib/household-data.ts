import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/data";
import type { EntryKind, HouseholdEntry } from "@/lib/household";

/** IST day of an ISO timestamp. */
const istDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);

export interface HouseholdCard {
  /** The card kept for home spends, or null. */
  cardId: string | null;
  /** Your cards, to pick from. */
  cards: { id: string; label: string }[];
}

/** The home card setting and the cards to choose from. */
export const loadHouseholdCard = cache(async (): Promise<HouseholdCard> => {
  const { supabase, user } = await requireUser();
  const [settings, cards] = await Promise.all([
    supabase
      .from("settings")
      .select("household_card_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("credit_cards")
      .select("id,label")
      .eq("user_id", user.id)
      .order("created_at"),
  ]);
  return {
    cardId: settings.error ? null : (settings.data?.household_card_id ?? null),
    cards: cards.data ?? [],
  };
});

/**
 * Every household log, oldest first. Spends on the home card (from alert
 * emails, since it was chosen) that haven't been typed or removed come in
 * as Unallocated spends that count with Mom (owner, 25 Dec 2026). Removed
 * ones stay hidden. Empty until the table exists.
 */
export const loadHousehold = cache(async (): Promise<HouseholdEntry[]> => {
  const { supabase, user } = await requireUser();
  const [{ data, error }, settings] = await Promise.all([
    supabase
      .from("household_entries")
      .select(
        "id,kind,amount,on_date,category,note,counts,card_txn_id,ignored,created_at",
      )
      .eq("user_id", user.id)
      .order("on_date")
      .order("created_at"),
    supabase
      .from("settings")
      .select("household_card_id,household_card_since")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  // Until the household migrations reach the hosted database.
  if (
    error?.code === "42P01" ||
    error?.code === "PGRST205" ||
    error?.code === "42703"
  )
    return [];
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const entries: HouseholdEntry[] = rows
    .filter((r) => !r.ignored)
    .map((r) => ({
      id: r.id,
      kind: r.kind as EntryKind,
      amount: r.amount,
      date: r.on_date,
      category: r.category,
      note: r.note,
      counts: r.counts,
      cardTxnId: r.card_txn_id,
    }));
  const card = settings.data?.household_card_id;
  const since = settings.data?.household_card_since;
  if (card && since) {
    const seen = new Set(rows.map((r) => r.card_txn_id).filter(Boolean));
    const spends = await supabase
      .from("card_transactions")
      .select("id,amount,merchant,happened_at")
      .eq("user_id", user.id)
      .eq("card_id", card)
      .eq("kind", "spend")
      .gte("happened_at", new Date(`${since}T00:00:00+05:30`).toISOString())
      .order("happened_at");
    for (const t of spends.data ?? [])
      if (!seen.has(t.id))
        entries.push({
          id: `card:${t.id}`,
          kind: "spent",
          amount: t.amount,
          date: istDate(t.happened_at),
          category: null,
          note: t.merchant,
          counts: true,
          cardTxnId: t.id,
        });
    entries.sort((a, b) => a.date.localeCompare(b.date));
  }
  return entries;
});
