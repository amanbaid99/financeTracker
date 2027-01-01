import "server-only";

import { cache } from "react";

import { requireUser } from "./data";
import { todayIST } from "./dates";
import type { Credit, LoanRepayment, Payback } from "./paybacks";

import {
  CATEGORIES,
  type BankSpend,
  type CardSpend,
  type Category,
  type PayeeTags,
  type Split,
} from "./spending";

const PAGE = 1000;
// The last 13 months: this month and a year back for the month picker
// (31 Dec 2026: two years made every visit slower for nothing).
const SINCE_DAYS = 400;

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

/** Card spends and bank money out from alert emails, and your cards. */
export const loadSpending = cache(async () => {
  const { supabase, user } = await requireUser();
  const since = new Date(Date.now() - SINCE_DAYS * 864e5).toISOString();
  const [
    cards,
    card,
    bank,
    credit,
    tagRows,
    profile,
    paybackRows,
    loanRows,
    splitRows,
    splitterRows,
    personLoans,
  ] = await Promise.all([
    supabase
      .from("credit_cards")
      .select("id,label,color")
      .eq("user_id", user.id)
      .order("created_at"),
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
    // Money in: what a friend paid back (lib/paybacks.ts).
    all((from, to) =>
      supabase
        .from("bank_transactions")
        .select("id,amount,party,happened_at")
        .eq("user_id", user.id)
        .eq("kind", "credit")
        .gte("happened_at", since)
        .order("happened_at")
        .order("id")
        .range(from, to),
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
    supabase
      .from("spend_paybacks")
      .select("credit_id,spend_source,spend_id,amount")
      .eq("user_id", user.id),
    // Payments on loans from a person, to leave out spends that went to
    // them (lib/paybacks.ts, loanMatches).
    supabase
      .from("loan_payments")
      .select("id,amount,paid_on,note,loans(name,emi)")
      .eq("user_id", user.id)
      .eq("kind", "repayment")
      .gte("paid_on", since.slice(0, 10)),
    // Spends you split (owner, 31 Dec 2026).
    supabase
      .from("spend_splits")
      .select("spend_source,spend_id,your_share,who,loans(name)")
      .eq("user_id", user.id),
    // Spends in the Splitter (owner, 1 Jan 2027).
    supabase
      .from("split_entries")
      .select("spend_source,spend_id,owner_share,split_people(name)")
      .eq("user_id", user.id)
      .not("spend_id", "is", null),
    // Loans from a person, for "the rest went toward a loan".
    supabase
      .from("loans")
      .select("id,name,emi,outstanding")
      .eq("user_id", user.id)
      .order("created_at"),
  ]);
  if (cards.error) throw new Error(cards.error.message);
  if (tagRows.error) throw new Error(tagRows.error.message);
  if (paybackRows.error) throw new Error(paybackRows.error.message);
  if (loanRows.error) throw new Error(loanRows.error.message);
  if (splitRows.error) throw new Error(splitRows.error.message);
  if (personLoans.error) throw new Error(personLoans.error.message);
  const splits = new Map<string, Split>();
  for (const r of splitRows.data ?? []) {
    const loan = Array.isArray(r.loans) ? r.loans[0] : r.loans;
    splits.set(`${r.spend_source}:${r.spend_id}`, {
      share: r.your_share,
      who: r.who,
      loan: loan?.name ?? null,
    });
  }
  // The Splitter wins over an older split of the same spend. Until its
  // migration reaches the database, there are none.
  if (
    splitterRows.error &&
    !["42P01", "PGRST205"].includes(splitterRows.error.code)
  )
    throw new Error(splitterRows.error.message);
  for (const r of splitterRows.data ?? []) {
    if (!r.spend_source || !r.spend_id) continue;
    const person = Array.isArray(r.split_people)
      ? r.split_people[0]
      : r.split_people;
    splits.set(`${r.spend_source}:${r.spend_id}`, {
      share: r.owner_share ?? 0,
      who: person?.name ?? null,
      loan: null,
      splitter: person?.name ?? "Splitter",
    });
  }
  const splitPeople =
    (
      await supabase
        .from("split_people")
        .select("id,name")
        .eq("user_id", user.id)
        .order("created_at")
    ).data ?? [];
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
    credits: credit.map((c): Credit => ({
      id: c.id,
      amount: c.amount,
      party: c.party,
      date: ist(c.happened_at),
    })),
    splits,
    splitPeople,
    personLoans: (personLoans.data ?? [])
      .filter((l) => !(l.emi && l.emi > 0) && l.outstanding > 0)
      .map((l) => ({ id: l.id, name: l.name })),
    repayments: (loanRows.data ?? []).flatMap((r): LoanRepayment[] => {
      const loan = Array.isArray(r.loans) ? r.loans[0] : r.loans;
      if (!loan || (loan.emi ?? 0) > 0) return [];
      return [
        {
          id: r.id,
          loan: loan.name,
          amount: r.amount,
          date: r.paid_on,
          note: r.note,
        },
      ];
    }),
    paybacks: (paybackRows.data ?? []).map((p): Payback => ({
      creditId: p.credit_id,
      spend:
        p.spend_id &&
        p.amount &&
        (p.spend_source === "card" || p.spend_source === "bank")
          ? { source: p.spend_source, id: p.spend_id, amount: p.amount }
          : null,
    })),
  };
});
