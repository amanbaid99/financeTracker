// Money a friend pays back (owner, 30 Dec 2026): a bank credit from a
// person that paid back one of your spends, so the spend doesn't count.
// The app suggests a match when the credit is the spend's amount, or half
// of it (a split bill), within a few weeks after it. You say yes or no;
// nothing counts until you do. Pure: callers pass rows and today in.

import {
  looksLikePerson,
  paysACard,
  payeeKey,
  type SpendItem,
} from "./spending";

/** Money into the bank, from the alert emails. */
export interface Credit {
  id: string;
  amount: number;
  party: string | null;
  /** yyyy-mm-dd in IST. */
  date: string;
  /** What's not linked to a spend yet (set by `openCredits`). */
  left?: number;
}

/** Your answer for a credit: the spend it paid back, or null for no. */
export interface Payback {
  creditId: string;
  spend: { source: "card" | "bank"; id: string; amount: number } | null;
}

/** A spend a credit could pay back. */
export interface PaybackSpend {
  source: "card" | "bank";
  id: string;
  name: string | null;
  amount: number;
  date: string;
}

export interface Suggestion {
  credit: Credit;
  spend: PaybackSpend;
  /** What comes off the spend. */
  amount: number;
  /** The credit is about half the spend: you split it. */
  half: boolean;
}

/** A credit counts as paid back only this long after the spend. */
export const PAYBACK_DAYS = 45;
/** Suggestions are for credits from the last this many days. */
const SUGGEST_DAYS = 60;

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 864e5;

/** `source:id` of a spend, the key for what's been paid back on it. */
export const spendKey = (source: "card" | "bank", id: string) =>
  `${source}:${id}`;

/** What's been paid back on each spend, by `spendKey`. */
export function paidBackBySpend(paybacks: Payback[]): Map<string, number> {
  const paid = new Map<string, number>();
  for (const p of paybacks)
    if (p.spend) {
      const k = spendKey(p.spend.source, p.spend.id);
      paid.set(k, (paid.get(k) ?? 0) + p.spend.amount);
    }
  return paid;
}

/**
 * Money from a person (not you) that you haven't answered for yet: what
 * can pay back a spend.
 */
export function openCredits(
  credits: Credit[],
  paybacks: Payback[],
  self: string | null,
): Credit[] {
  // One payment can pay back several spends (owner, 31 Dec 2026): what's
  // left of it stays open. A "no" closes it.
  const no = new Set(paybacks.filter((p) => !p.spend).map((p) => p.creditId));
  const used = new Map<string, number>();
  for (const p of paybacks)
    if (p.spend)
      used.set(p.creditId, (used.get(p.creditId) ?? 0) + p.spend.amount);
  const me = self ? payeeKey(self) : null;
  return credits.flatMap((c) => {
    const spent = used.get(c.id) ?? 0;
    const left = c.amount - spent;
    // Once answered, a few rupees left over (rounding) don't reopen it
    // (owner, 1 Jan 2027: ₹1 left of ₹22,960 matched a ₹3 spend).
    const crumbs =
      spent > 0 && left <= Math.max(10, Math.round(c.amount * 0.01));
    return !no.has(c.id) &&
      left > 0 &&
      !crumbs &&
      looksLikePerson(c.party) &&
      (me === null || payeeKey(c.party) !== me)
      ? [{ ...c, left }]
      : [];
  });
}

/** Close enough: within ₹10 or 1%, whichever is more. */
const near = (a: number, b: number) =>
  Math.abs(a - b) <= Math.max(10, Math.round(b * 0.01));

/**
 * Suggested matches, newest credit first. Every credit and spend in the
 * weeks before it is a possible pair: the same amount beats half of it
 * (only for spends of ₹500 or more), then the closer amount, then the
 * closer date. The best pairs are taken first; a credit gets one spend and
 * a spend isn't suggested beyond what's left of it.
 */
export function suggestPaybacks({
  credits,
  spends,
  paybacks,
  self,
  today,
  splits = new Map(),
}: {
  credits: Credit[];
  spends: PaybackSpend[];
  paybacks: Payback[];
  self: string | null;
  today: string;
  /** Your share of split spends: only the rest can be paid back. */
  splits?: Map<
    string,
    { share: number; loan: string | null; splitter?: string | null }
  >;
}): Suggestion[] {
  const left = new Map<string, number>();
  const paid = paidBackBySpend(paybacks);
  for (const s of spends) {
    const k = spendKey(s.source, s.id);
    const split = splits.get(k);
    // A split toward a loan isn't owed back; any other split is the rest.
    // In the Splitter, the ledger settles it, not a payback.
    const owed = split
      ? split.loan || split.splitter
        ? 0
        : s.amount - split.share
      : s.amount;
    left.set(k, owed - (paid.get(k) ?? 0));
  }
  const me = self ? payeeKey(self) : null;
  const candidates = spends.filter(
    (s) =>
      !(s.source === "bank" && paysACard(s.name)) &&
      !(me !== null && payeeKey(s.name) === me),
  );
  const recent = openCredits(credits, paybacks, self).filter(
    (c) => dayNumber(today) - dayNumber(c.date) <= SUGGEST_DAYS,
  );
  const pairs: {
    credit: Credit;
    spend: PaybackSpend;
    half: boolean;
    diff: number;
    gap: number;
  }[] = [];
  for (const credit of recent)
    for (const s of candidates) {
      const gap = dayNumber(credit.date) - dayNumber(s.date);
      if (gap < 0 || gap > PAYBACK_DAYS) continue;
      const rest = left.get(spendKey(s.source, s.id)) ?? 0;
      if (rest <= 0) continue;
      const has = credit.left ?? credit.amount;
      const split = splits.has(spendKey(s.source, s.id));
      const whole = near(has, rest);
      // A split already says what's owed: only that matches.
      const half = !whole && !split && rest >= 500 && near(has, rest / 2);
      if (!whole && !half) continue;
      const diff = Math.abs(has - (whole ? rest : rest / 2));
      pairs.push({ credit, spend: s, half, diff, gap });
    }
  pairs.sort(
    (x, y) =>
      Number(x.half) - Number(y.half) || x.diff - y.diff || x.gap - y.gap,
  );
  const used = new Set<string>();
  const out: Suggestion[] = [];
  for (const p of pairs) {
    if (used.has(p.credit.id)) continue;
    const k = spendKey(p.spend.source, p.spend.id);
    const rest = left.get(k) ?? 0;
    if (rest <= 0) continue;
    // A half match needs half to be left; a whole match all of it.
    const has = p.credit.left ?? p.credit.amount;
    const want = p.half ? rest / 2 : rest;
    if (!near(has, want) && !p.half) continue;
    const amount = Math.min(has, rest);
    used.add(p.credit.id);
    left.set(k, rest - amount);
    out.push({ credit: p.credit, spend: p.spend, amount, half: p.half });
  }
  return out.sort((a, b) =>
    a.credit.date < b.credit.date ? 1 : a.credit.date > b.credit.date ? -1 : 0,
  );
}

/** A payment logged on a loan from a person (no EMI), such as Mom's. */
export interface LoanRepayment {
  id: string;
  loan: string;
  amount: number;
  date: string;
  note: string | null;
}

/**
 * Spends that look like they went toward a loan from a person (owner, 31
 * Dec 2026): you bought something for Mom and logged it on her loan, so
 * it isn't your Personal spending. The same amount within a day of the
 * payment; each payment and spend matched once. Spends you set a category
 * on yourself are left alone.
 */
export function loanMatches(
  repayments: LoanRepayment[],
  items: SpendItem[],
): { repayment: LoanRepayment; item: SpendItem }[] {
  const used = new Set<string>();
  const out: {
    repayment: LoanRepayment;
    item: SpendItem;
  }[] = [];
  for (const r of repayments.toSorted((a, b) => (a.date < b.date ? -1 : 1))) {
    const item = items
      .filter(
        (i) =>
          !used.has(`${i.source}:${i.id}`) &&
          i.how !== "spend" &&
          i.category !== "not_personal" &&
          i.amount === r.amount &&
          Math.abs(dayNumber(i.date) - dayNumber(r.date)) <= 1,
      )
      .toSorted(
        (a, b) =>
          Math.abs(dayNumber(a.date) - dayNumber(r.date)) -
          Math.abs(dayNumber(b.date) - dayNumber(r.date)),
      )[0];
    if (!item) continue;
    used.add(`${item.source}:${item.id}`);
    out.push({ repayment: r, item });
  }
  return out;
}
