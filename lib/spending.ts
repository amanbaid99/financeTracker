// Spending for a month: card spends from alert emails and bank money out
// (Kotak UPI alerts). Card spends get a category from fixed words in the
// merchant name; no AI. Bank payments are "UPI", and a card spend whose
// merchant matches nothing is "Others". Pure: callers pass the rows in.

import { formatINR } from "./format";

export const CATEGORIES = [
  "food",
  "groceries",
  "shopping",
  "travel",
  "bills",
  "fun",
  "health",
  "upi",
  "others",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "Food",
  groceries: "Groceries",
  shopping: "Shopping",
  travel: "Travel",
  bills: "Bills and utilities",
  fun: "Fun",
  health: "Health",
  upi: "UPI",
  others: "Others",
};

// Words in the merchant name, lower case. First match wins, in this order.
// Bank alerts often run words together ("SwiggyLimited",
// "BLUETOKAICOFFEEROAST"), so words of 5 letters or more match anywhere in
// the name. Shorter ones must start a word, so "ola" doesn't match "cola".
const WORDS: [Exclude<Category, "upi" | "others">, string[]][] = [
  [
    "groceries",
    [
      "blink",
      "zepto",
      "instamart",
      "bigbasket",
      "dmart",
      "grofers",
      "jiomart",
      "supermarket",
      "grocer",
      "bazaar",
      "countrydelight",
      "country delight",
      "grocer",
      "kirana",
    ],
  ],
  [
    "food",
    [
      "swiggy",
      "zomato",
      "restaur",
      "dining",
      "beverage",
      "chaayos",
      "tokai",
      "mc donald",
      "cafe",
      "coffee",
      "starbucks",
      "domino",
      "pizza",
      "mcdonald",
      "kfc",
      "burger",
      "bakery",
      "kitchen",
      "food",
      "biryani",
      "eatery",
      "dhaba",
      "chai",
      "canteen",
      "yacht",
    ],
  ],
  [
    "shopping",
    [
      "amazon",
      "flipkart",
      "myntra",
      "westside",
      "mr diy",
      "perfume",
      "fashion",
      "aditya birla",
      "ajio",
      "nykaa",
      "meesho",
      "croma",
      "reliance",
      "decathlon",
      "ikea",
      "lifestyle",
      "westside",
      "zara",
      "h&m",
      "uniqlo",
      "tata cliq",
      "mall",
    ],
  ],
  [
    "travel",
    [
      "uber",
      "ola",
      "rapido",
      "irctc",
      "makemytrip",
      "make my trip",
      "confirmticket",
      "goibibo",
      "cleartrip",
      "indigo",
      "air india",
      "vistara",
      "akasa",
      "airline",
      "airport",
      "metro",
      "fastag",
      "petrol",
      "fuel",
      "petroleum",
      "hpcl",
      "bpcl",
      "iocl",
      "indian oil",
      "shell",
      "hotel",
      "booking.com",
      "agoda",
      "airbnb",
    ],
  ],
  [
    "bills",
    [
      "airtel",
      "jio",
      "vodafone",
      "bsnl",
      "electricity",
      "bescom",
      "tata power",
      "adani",
      "broadband",
      "fibernet",
      "tata play",
      "dreamplug",
      "recharge",
      "insurance",
      "gas",
      "water",
      "utilit",
    ],
  ],
  [
    "fun",
    [
      "netflix",
      "spotify",
      "hotstar",
      "prime video",
      "youtube",
      "bookmyshow",
      "pvr",
      "inox",
      "apple",
      "google play",
      "steam",
      "playstation",
    ],
  ],
  [
    "health",
    [
      "pharmacy",
      "apollo",
      "medplus",
      "1mg",
      "pharmeasy",
      "netmeds",
      "hospital",
      "clinic",
      "practo",
      "diagnostic",
      "gym",
      "cult",
      "chemist",
      "medical",
      "health",
    ],
  ],
];

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RULES = WORDS.map(([category, words]) => {
  const long = words.filter((w) => w.length >= 5).map(escape);
  const short = words.filter((w) => w.length < 5).map(escape);
  const parts = [
    ...(long.length ? [`(${long.join("|")})`] : []),
    ...(short.length ? [`(^|[^a-z0-9])(${short.join("|")})`] : []),
  ];
  return [category, new RegExp(parts.join("|"), "i")] as const;
});

/** A card spend's category from its merchant name; "others" if none match. */
export function categoryOf(merchant: string | null): Category {
  if (!merchant) return "others";
  return RULES.find(([, re]) => re.test(merchant))?.[0] ?? "others";
}

/** Categories you can tag a merchant with (UPI is for bank payments only). */
export const TAG_CATEGORIES = CATEGORIES.filter(
  (c): c is Exclude<Category, "upi"> => c !== "upi",
);

/** Your own categories by merchant key (see `merchantKey`). */
export type MerchantTags = Record<string, Exclude<Category, "upi">>;

/** How a merchant is saved for tags: trimmed, lower case. */
export const merchantKey = (merchant: string | null) =>
  (merchant ?? "").trim().toLowerCase();

/** Your tag for the merchant when there is one, else the fixed words. */
function categoryFor(merchant: string | null, tags: MerchantTags): Category {
  return tags[merchantKey(merchant)] ?? categoryOf(merchant);
}

export interface CardSpend {
  cardId: string;
  amount: number;
  merchant: string | null;
  /** yyyy-mm-dd in IST. */
  date: string;
}
export interface BankSpend {
  amount: number;
  party: string | null;
  date: string;
}
export interface Slice<K extends string = string> {
  key: K;
  label: string;
  amount: number;
  /** Whole percent of the month's total, adding up to 100. */
  pct: number;
}

/** `yyyy-mm` of a `yyyy-mm-dd` date. */
export const monthKey = (date: string) => date.slice(0, 7);

/** "December 2026" for `2026-12`. */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The month before `yyyy-mm`. */
export function prevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/**
 * A bank payment that pays a credit card bill: the card spends already
 * count, so it isn't spending again.
 */
export function paysACard(party: string | null): boolean {
  return !!party && /\b(cred|credit ?card|card ?payment|cards?)\b/i.test(party);
}

/** Whole percents adding up to 100 (largest remainder), largest first. */
function slices<K extends string>(
  parts: { key: K; label: string; amount: number }[],
): Slice<K>[] {
  const kept = parts
    .filter((p) => p.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const total = kept.reduce((s, p) => s + p.amount, 0);
  if (total <= 0) return [];
  const raw = kept.map((p) => (p.amount / total) * 100);
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((s, n) => s + n, 0);
  raw
    .map((r, i) => ({ i, rest: r - Math.floor(r) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ i }) => {
      if (left > 0) {
        pct[i] += 1;
        left -= 1;
      }
    });
  return kept.map((p, i) => ({ ...p, pct: pct[i] }));
}

export interface MonthSpending {
  month: string;
  total: number;
  byCategory: Slice<Category>[];
  byCard: Slice[];
  /** Spends on cards, all cards together. */
  cards: number;
  /** Bank money out by UPI (card bill payments left out). */
  upi: number;
  /** Every spend in each category, newest first. */
  items: Partial<Record<Category, SpendItem[]>>;
}

/** One spend inside a category. */
export interface SpendItem {
  /** The merchant (card) or who was paid (UPI), as the alert gave it. */
  name: string;
  date: string;
  amount: number;
  /** The card's label, or null for UPI. */
  card: string | null;
  /** In this category because you tagged the merchant. */
  tagged: boolean;
}

/** One month's spending by category and by card. */
export function monthSpending(
  month: string,
  cardSpends: CardSpend[],
  bankSpends: BankSpend[],
  cards: { id: string; label: string }[],
  tags: MerchantTags = {},
): MonthSpending {
  return spendingWhere(
    month,
    (d) => monthKey(d) === month,
    cardSpends,
    bankSpends,
    cards,
    tags,
  );
}

/**
 * Spending between two `yyyy-mm-dd` dates, both days counted. `month` is
 * set to the from date's month, for nothing but the shape.
 */
export function rangeSpending(
  from: string,
  to: string,
  cardSpends: CardSpend[],
  bankSpends: BankSpend[],
  cards: { id: string; label: string }[],
  tags: MerchantTags = {},
): MonthSpending {
  return spendingWhere(
    monthKey(from),
    (d) => d >= from && d <= to,
    cardSpends,
    bankSpends,
    cards,
    tags,
  );
}

/**
 * A from and to date from the address, or null when either is missing or
 * not a real date. Swapped when given the wrong way round; to is never
 * after today.
 */
export function readRange(
  from: string | undefined,
  to: string | undefined,
  today: string,
): { from: string; to: string } | null {
  const ok = (d: string | undefined): d is string => {
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const t = Date.parse(`${d}T00:00:00Z`);
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
  };
  if (!ok(from) || !ok(to)) return null;
  let [a, b] = from <= to ? [from, to] : [to, from];
  if (b > today) b = today;
  if (a > b) a = b;
  return { from: a, to: b };
}

/** A short note on a date range: how many days and where most went. */
export function rangeNote(now: MonthSpending, from: string, to: string) {
  const days =
    Math.round(
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5,
    ) + 1;
  if (now.total <= 0) return "Nothing spent in these dates.";
  const parts = [
    `${days} day${days === 1 ? "" : "s"}, about ${formatINR(Math.round(now.total / days))} a day.`,
  ];
  const top = now.byCategory[0];
  if (top)
    parts.push(
      top.key === "others"
        ? `Most of it didn't match a category (${top.pct}%).`
        : `Most went to ${top.label} (${top.pct}%).`,
    );
  return parts.join(" ");
}

function spendingWhere(
  month: string,
  inside: (date: string) => boolean,
  cardSpends: CardSpend[],
  bankSpends: BankSpend[],
  cards: { id: string; label: string }[],
  tags: MerchantTags,
): MonthSpending {
  const card = cardSpends.filter((s) => inside(s.date));
  const bank = bankSpends.filter((s) => inside(s.date) && !paysACard(s.party));
  const byCat = new Map<Category, number>();
  for (const s of card) {
    const c = categoryFor(s.merchant, tags);
    byCat.set(c, (byCat.get(c) ?? 0) + s.amount);
  }
  const upi = bank.reduce((t, s) => t + s.amount, 0);
  if (upi > 0) byCat.set("upi", upi);
  const byCardId = new Map<string, number>();
  for (const s of card)
    byCardId.set(s.cardId, (byCardId.get(s.cardId) ?? 0) + s.amount);
  const cardsTotal = card.reduce((t, s) => t + s.amount, 0);
  const cardLabel = (id: string) =>
    cards.find((c) => c.id === id)?.label ?? "A removed card";
  const items: Partial<Record<Category, SpendItem[]>> = {};
  const add = (c: Category, item: SpendItem) => (items[c] ??= []).push(item);
  for (const s of card)
    add(categoryFor(s.merchant, tags), {
      name: s.merchant?.trim() || "No name",
      date: s.date,
      amount: s.amount,
      card: cardLabel(s.cardId),
      tagged: merchantKey(s.merchant) in tags,
    });
  for (const s of bank)
    add("upi", {
      name: s.party?.trim() || "No name",
      date: s.date,
      amount: s.amount,
      card: null,
      tagged: false,
    });
  // Newest first; the same day, largest first.
  for (const list of Object.values(items))
    list.sort((a, b) =>
      a.date === b.date ? b.amount - a.amount : a.date < b.date ? 1 : -1,
    );
  return {
    month,
    total: cardsTotal + upi,
    byCategory: slices(
      [...byCat].map(([key, amount]) => ({
        key,
        label: CATEGORY_LABEL[key],
        amount,
      })),
    ),
    byCard: slices(
      [...byCardId].map(([id, amount]) => ({
        key: id,
        label: cardLabel(id),
        amount,
      })),
    ),
    cards: cardsTotal,
    upi,
    items,
  };
}

/** Months with any spending, newest first. */
export function spendingMonths(
  cardSpends: CardSpend[],
  bankSpends: BankSpend[],
): string[] {
  const months = new Set<string>();
  for (const s of cardSpends) months.add(monthKey(s.date));
  for (const s of bankSpends)
    if (!paysACard(s.party)) months.add(monthKey(s.date));
  return [...months].sort().reverse();
}

/**
 * A short note on the month: the total, where most went, and the change
 * from the month before when there's data for it. "So far" while the month
 * is still running.
 */
export function spendingNote(
  now: MonthSpending,
  before: MonthSpending | null,
  today: string,
): string {
  if (now.total <= 0) return "Nothing spent this month yet.";
  const running = monthKey(today) === now.month;
  const parts = [`${formatINR(now.total)} spent${running ? " so far" : ""}.`];
  const top = now.byCategory[0];
  if (top)
    parts.push(
      top.key === "others"
        ? `Most of it didn't match a category (${top.pct}%).`
        : `Most went to ${top.label} (${top.pct}%).`,
    );
  if (before && before.total > 0) {
    const diff = now.total - before.total;
    const when = monthLabel(before.month).split(" ")[0];
    if (running) {
      // Halfway through a month, compare with all of last month.
      parts.push(
        diff > 0
          ? `Already ${formatINR(diff)} more than all of ${when}.`
          : diff === 0
            ? `Already the same as all of ${when}.`
            : `${formatINR(-diff)} left before you pass ${when}.`,
      );
    } else if (diff !== 0)
      parts.push(
        `${formatINR(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than ${when}.`,
      );
    else parts.push(`Same as ${when}.`);
  }
  return parts.join(" ");
}

/**
 * The note without its first sentence (the total), for under the big
 * number on Spending, which already shows it.
 */
export function spendingDetail(
  now: MonthSpending,
  before: MonthSpending | null,
  today: string,
): string {
  if (now.total <= 0) return "Nothing spent this month yet.";
  return spendingNote(now, before, today).replace(/^[^.]*\.\s*/, "");
}
