import "server-only";

import { cache } from "react";
import { requireUser } from "./data";
import { todayIST } from "./dates";
import {
  TAG_CATEGORIES,
  type BankSpend,
  type CardSpend,
  type MerchantTags,
} from "./spending";

const PAGE = 1000;
// The last two years is plenty for the month picker.
const SINCE_DAYS = 730;

/**
 * Every row of a query, a page at a time: the hosted database returns at
 * most 1000 rows per request.
 */
async function all<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Card spends and bank money out from alert emails, and your cards. */
export const loadSpending = cache(async () => {
  const { supabase, user } = await requireUser();
  const since = new Date(Date.now() - SINCE_DAYS * 864e5).toISOString();
  const [cards, card, bank, tagRows] = await Promise.all([
    supabase
      .from("credit_cards")
      .select("id,label,color")
      .eq("user_id", user.id)
      .order("created_at"),
    all((from, to) =>
      supabase
        .from("card_transactions")
        .select("id,card_id,amount,merchant,happened_at")
        .eq("user_id", user.id)
        .eq("kind", "spend")
        .gte("happened_at", since)
        .order("happened_at")
        .order("id")
        .range(from, to),
    ),
    // Until the bank alert migration reaches the hosted database: none.
    all((from, to) =>
      supabase
        .from("bank_transactions")
        .select("id,amount,party,happened_at")
        .eq("user_id", user.id)
        .eq("kind", "debit")
        .gte("happened_at", since)
        .order("happened_at")
        .order("id")
        .range(from, to),
    ).catch(() => []),
    // Until the merchant tags migration reaches the hosted database: none.
    supabase
      .from("merchant_categories")
      .select("merchant,category")
      .eq("user_id", user.id)
      .then(({ data }) => data ?? []),
  ]);
  if (cards.error) throw new Error(cards.error.message);
  const tags: MerchantTags = {};
  for (const t of tagRows)
    if ((TAG_CATEGORIES as readonly string[]).includes(t.category))
      tags[t.merchant] = t.category as MerchantTags[string];
  const ist = (at: string) => todayIST(new Date(at));
  return {
    today: todayIST(),
    cards: cards.data ?? [],
    tags,
    cardSpends: card.map((s): CardSpend => ({
      cardId: s.card_id,
      amount: s.amount,
      merchant: s.merchant,
      date: ist(s.happened_at),
    })),
    bankSpends: bank.map((s): BankSpend => ({
      amount: s.amount,
      party: s.party,
      date: ist(s.happened_at),
    })),
  };
});
