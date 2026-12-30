import "server-only";

import { cache } from "react";
import { loadBudgetSheet } from "./budget-ratio-data";
import { loadBudget, requireUser } from "./data";
import { todayIST } from "./dates";
import {
  budgetView,
  emisAsLines,
  readSimpleBudget,
  settle,
} from "./simple-budget";
import {
  CATEGORIES,
  type BankSpend,
  type CardSpend,
  type Category,
  type PayeeTags,
} from "./spending";

const PAGE = 1000;
// The last two years is plenty for the month picker.
const SINCE_DAYS = 730;

const asCategory = (c: string | null): Category | null =>
  c && (CATEGORIES as readonly string[]).includes(c) ? (c as Category) : null;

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

/**
 * Rows with their own category, or without it until the spend categories
 * migration reaches the hosted database (then every spend is automatic).
 */
async function withCategory<T extends { category: string | null }, U>(
  withIt: () => Promise<T[]>,
  without: () => Promise<U[]>,
): Promise<(T | (U & { category: null }))[]> {
  try {
    return await withIt();
  } catch {
    return (await without()).map((r) => ({ ...r, category: null }));
  }
}

/**
 * Personal a month from Budget, the same number Budget shows: what's left
 * of the salary after fixed costs, EMIs and Save and invest. Null with no
 * salary yet.
 */
export const loadPersonal = cache(async (): Promise<number | null> => {
  const { loanEmis, recordIncome } = await loadBudget();
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  if (sheet.error) return null;
  const b = settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis));
  return b.salary > 0 ? budgetView(b).personal : null;
});

/** Card spends and bank money out from alert emails, and your cards. */
export const loadSpending = cache(async () => {
  const { supabase, user } = await requireUser();
  const since = new Date(Date.now() - SINCE_DAYS * 864e5).toISOString();
  const [cards, card, bank, tagRows, profile] = await Promise.all([
    supabase
      .from("credit_cards")
      .select("id,label,color")
      .eq("user_id", user.id)
      .order("created_at"),
    withCategory(
      () =>
        all((from, to) =>
          supabase
            .from("card_transactions")
            .select("id,card_id,amount,merchant,happened_at,category")
            .eq("user_id", user.id)
            .eq("kind", "spend")
            .gte("happened_at", since)
            .order("happened_at")
            .order("id")
            .range(from, to),
        ),
      () =>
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
    ),
    withCategory(
      () =>
        all((from, to) =>
          supabase
            .from("bank_transactions")
            .select("id,amount,party,happened_at,category")
            .eq("user_id", user.id)
            .eq("kind", "debit")
            .gte("happened_at", since)
            .order("happened_at")
            .order("id")
            .range(from, to),
        ),
      () =>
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
        ),
    ),
    supabase
      .from("merchant_categories")
      .select("merchant,category")
      .eq("user_id", user.id),
    // Your name: UPI to it is money to your own account.
    supabase
      .from("profiles")
      .select("name")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (cards.error) throw new Error(cards.error.message);
  if (tagRows.error) throw new Error(tagRows.error.message);
  const tags: PayeeTags = {};
  for (const t of tagRows.data ?? []) {
    const c = asCategory(t.category);
    if (c) tags[t.merchant] = c;
  }
  const ist = (at: string) => todayIST(new Date(at));
  return {
    today: todayIST(),
    cards: cards.data ?? [],
    tags,
    self: profile.data?.name?.trim() || null,
    cardSpends: card.map((s): CardSpend => ({
      id: s.id,
      cardId: s.card_id,
      amount: s.amount,
      merchant: s.merchant,
      date: ist(s.happened_at),
      category: asCategory(s.category),
    })),
    bankSpends: bank.map((s): BankSpend => ({
      id: s.id,
      amount: s.amount,
      party: s.party,
      date: ist(s.happened_at),
      category: asCategory(s.category),
    })),
  };
});
