// Spending for a month (back 30 Dec 2026): card spends from alert emails
// and bank money out (Kotak UPI alerts), each in a category. No AI: payee
// names can be people's names. A spend's category, first that applies:
//   1. one you set on that spend,
//   2. one you set for every spend from that payee,
//   3. money to your own name (from your profile) is Not personal, then
//      fixed words in the name,
//   4. a guess for UPI to a person: small amounts are Daily travel (autos),
//      bigger ones Paid to people,
//   5. Others.
// Not personal (to your own account, investments, rent) is left out of
// what you spent. Pure: callers pass the rows in.

import { formatINR } from "./format";

export const CATEGORIES = [
  "food",
  "groceries",
  "shopping",
  "daily_travel",
  "travel",
  "bills",
  "fun",
  "health",
  "people",
  "others",
  "not_personal",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "Food and eating out",
  groceries: "Groceries",
  shopping: "Shopping",
  daily_travel: "Daily travel",
  travel: "Travel and trips",
  bills: "Bills and utilities",
  fun: "Fun",
  health: "Health",
  people: "Paid to people",
  others: "Others",
  not_personal: "Not personal",
};

/**
 * Can you cut it? Wants are easy to cut back next month, needs mostly
 * aren't, unsure isn't sorted yet. Not personal doesn't count at all. A
 * fixed rule, no setting (owner builds for one person).
 */
export type CategoryKind = "want" | "need" | "unsure" | "skip";
export const CATEGORY_KIND: Record<Category, CategoryKind> = {
  food: "want",
  shopping: "want",
  travel: "want",
  fun: "want",
  groceries: "need",
  daily_travel: "need",
  bills: "need",
  health: "need",
  people: "unsure",
  others: "unsure",
  not_personal: "skip",
};

// Words in the name, lower case. First match wins, in this order. Alerts
// often run words together ("SwiggyLimited", "BLUETOKAICOFFEEROAST"), so
// words of 5 letters or more match anywhere in the name. Shorter ones must
// start a word, so "ola" doesn't match "cola".
const WORDS: [Exclude<Category, "people" | "others">, string[]][] = [
  [
    "not_personal",
    [
      "indmoney",
      "indstocks",
      "mutual fund",
      "mutualfund",
      "mf",
      "sip",
      "nach",
      "self transfer",
      "own account",
      "rent",
      "nobroker",
    ],
  ],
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
      "kirana",
      "milk",
      "dairy",
      "vegetable",
      "fruits",
    ],
  ],
  [
    "daily_travel",
    [
      "uber",
      "ola",
      "rapido",
      "namma yatri",
      "blusmart",
      "metro",
      "mmrda",
      "fastag",
      "petrol",
      "fuel",
      "petroleum",
      "hpcl",
      "bpcl",
      "iocl",
      "indian oil",
      "shell",
      "parking",
      "auto",
      "rickshaw",
      "taxi",
    ],
  ],
  [
    "travel",
    [
      "irctc",
      "makemytrip",
      "make my trip",
      "confirmticket",
      "ibibo",
      "goibibo",
      "cleartrip",
      "ixigo",
      "redbus",
      "indigo",
      "air india",
      "vistara",
      "akasa",
      "spicejet",
      "airline",
      "airport",
      "hotel",
      "resort",
      "booking.com",
      "agoda",
      "airbnb",
      "oyo",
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
      "station",
      "hospitalit",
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
      "zara",
      "h&m",
      "uniqlo",
      "tata cliq",
      "miniso",
      "mall",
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
      "bharatconnect",
      "bharat connect",
      "utilit",
      "gas",
      "water",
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
      "district",
      "pvr",
      "inox",
      "apple",
      "google play",
      "steam",
      "playstation",
      "wines",
      "liquor",
      "brew",
      "club",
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

/** A category from fixed words in the name, or null when none match. */
export function wordCategory(name: string | null): Category | null {
  if (!name) return null;
  return RULES.find(([, re]) => re.test(name))?.[0] ?? null;
}

// Words that mean a business, not a person.
const BUSINESS =
  /\b(ltd|limited|pvt|private|llp|inc|co|company|corp|foods?|wines|stores?|shop|shoppe|general|enterprises?|traders?|services?|mart|cafe|hotel|restaurant|medical|pharma|india|technologies|tech|solutions|agency|cent(er|re)|bank|payments?|retail|industries|sons|brothers|fund|funds|redemption|ac|account|refund|salary|interest|dividend|cashback|reversal|withdrawal|card|credit|global|trust|society|govt|government|tax|insurance)\b/i;

/**
 * Looks like a person's name: two to five words of letters only (a title
 * like Mr or a "Md." is fine), and no business words.
 */
export function looksLikePerson(name: string | null): boolean {
  if (!name) return false;
  const t = name.trim();
  if (!/^[a-z .']+$/i.test(t) || BUSINESS.test(t)) return false;
  const words = t.split(/\s+/).filter((w) => w.replace(/\./g, "").length > 0);
  return words.length >= 2 && words.length <= 5;
}

/**
 * UPI to a person up to this much is guessed to be Daily travel (autos).
 * Owner, 31 Dec 2026: ₹100, not ₹200; above it goes to To sort.
 */
export const SMALL_UPI = 100;

/** How a spend got its category. */
export type How = "spend" | "payee" | "words" | "self" | "guess" | "none";

/** Your own categories by payee key (see `payeeKey`). */
export type PayeeTags = Record<string, Category>;

/** How a payee is saved for tags: trimmed, lower case, spaces squeezed. */
export const payeeKey = (name: string | null) =>
  (name ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** The category the app gives a spend, without your own for that spend. */
export function autoCategory(
  name: string | null,
  amount: number,
  bank: boolean,
  /** Your name from your profile: money to it is to your own account. */
  self: string | null = null,
): { category: Category; how: How } {
  if (bank && self && payeeKey(self) && payeeKey(name) === payeeKey(self))
    return { category: "not_personal", how: "self" };
  const w = wordCategory(name);
  if (w) return { category: w, how: "words" };
  if (bank && looksLikePerson(name))
    return amount <= SMALL_UPI
      ? { category: "daily_travel", how: "guess" }
      : { category: "people", how: "guess" };
  return { category: "others", how: "none" };
}

/** A spend's category: yours for the spend, the payee's, or the app's. */
export function categorize(
  s: {
    name: string | null;
    amount: number;
    bank: boolean;
    own: Category | null;
  },
  tags: PayeeTags,
  self: string | null = null,
): { category: Category; how: How } {
  if (s.own) return { category: s.own, how: "spend" };
  const tag = tags[payeeKey(s.name)];
  if (tag) return { category: tag, how: "payee" };
  return autoCategory(s.name, s.amount, s.bank, self);
}

export interface CardSpend {
  id: string;
  cardId: string;
  amount: number;
  merchant: string | null;
  /** yyyy-mm-dd in IST. */
  date: string;
  /** Your category for this spend, if you set one. */
  category: Category | null;
}
export interface BankSpend {
  id: string;
  amount: number;
  party: string | null;
  date: string;
  category: Category | null;
}
export interface Slice<K extends string = string> {
  key: K;
  label: string;
  amount: number;
  /** Whole percent of the total, adding up to 100. */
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

/** Days in `yyyy-mm`. */
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * A bank payment that pays a credit card bill: the card spends already
 * count, so it isn't spending again.
 */
export function paysACard(party: string | null): boolean {
  return (
    !!party &&
    (/\b(cred|credit ?cards?|cards? ?(payment|bill)s?|cards and payment)\b/i.test(
      party,
    ) ||
      // A bank's own card, such as "SBI Card" or "HDFC Bank Cards". Not a
      // shop that sells cards (31 Dec 2026).
      /\b(sbi|hdfc|icici|axis|kotak|hsbc|amex|american express|idfc|rbl|yes|indusind|au|onecard|one card)( bank)? ?cards?\b/i.test(
        party,
      ))
  );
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

/** One spend inside a category. */
export interface SpendItem {
  id: string;
  source: "card" | "bank";
  /** The merchant (card) or who was paid (UPI), as the alert gave it. */
  name: string;
  date: string;
  amount: number;
  /** The card's label, or null for UPI. */
  card: string | null;
  how: How;
  /** It looks like a person's name: a change is for this spend only. */
  person: boolean;
  /** Paid back by friends: it counts as `amount - paidBack`. */
  paidBack: number;
  /** The category it's in, and the one the app gives it without yours. */
  category: Category;
  auto: Category;
}

export interface MonthSpending {
  month: string;
  /** What you spent: everything but Not personal. */
  total: number;
  /** Categories you spent in, Not personal left out. */
  byCategory: Slice<Category>[];
  byCard: Slice[];
  /** Spends on cards, all cards together (Not personal left out). */
  cards: number;
  /** Bank money out by UPI (card bills and Not personal left out). */
  upi: number;
  /** Money out that isn't Personal spending. */
  notPersonal: number;
  /** Paid back by friends, already taken off the total. */
  paidBack: number;
  /** Wants, needs and not sorted yet, from `CATEGORY_KIND`. */
  kinds: { want: number; need: number; unsure: number };
  /** Every spend in each category, newest first. */
  items: Partial<Record<Category, SpendItem[]>>;
}

/** One month's spending by category and by card. */
export function monthSpending(
  month: string,
  cardSpends: CardSpend[],
  bankSpends: BankSpend[],
  cards: { id: string; label: string }[],
  tags: PayeeTags = {},
  self: string | null = null,
  paid: Map<string, number> = new Map(),
): MonthSpending {
  return spendingWhere(
    month,
    (d) => monthKey(d) === month,
    cardSpends,
    bankSpends,
    cards,
    tags,
    self,
    paid,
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
  tags: PayeeTags = {},
  self: string | null = null,
  paid: Map<string, number> = new Map(),
): MonthSpending {
  return spendingWhere(
    monthKey(from),
    (d) => d >= from && d <= to,
    cardSpends,
    bankSpends,
    cards,
    tags,
    self,
    paid,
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

function spendingWhere(
  month: string,
  inside: (date: string) => boolean,
  cardSpends: CardSpend[],
  bankSpends: BankSpend[],
  cards: { id: string; label: string }[],
  tags: PayeeTags,
  self: string | null,
  /** Paid back by friends, by `source:id` (lib/paybacks.ts). */
  paid: Map<string, number>,
): MonthSpending {
  const cardLabel = (id: string) =>
    cards.find((c) => c.id === id)?.label ?? "A removed card";
  const all = [
    ...cardSpends
      .filter((s) => inside(s.date))
      .map((s) => ({
        id: s.id,
        source: "card" as const,
        name: s.merchant,
        amount: s.amount,
        date: s.date,
        own: s.category,
        cardId: s.cardId as string | null,
      })),
    ...bankSpends
      .filter((s) => inside(s.date) && !paysACard(s.party))
      .map((s) => ({
        id: s.id,
        source: "bank" as const,
        name: s.party,
        amount: s.amount,
        date: s.date,
        own: s.category,
        cardId: null as string | null,
      })),
  ];
  const items: Partial<Record<Category, SpendItem[]>> = {};
  const byCat = new Map<Category, number>();
  const byCardId = new Map<string, number>();
  let cardsTotal = 0;
  let upi = 0;
  let paidBack = 0;
  for (const s of all) {
    const bank = s.source === "bank";
    const { category, how } = categorize(
      { name: s.name, amount: s.amount, bank, own: s.own },
      tags,
      self,
    );
    const auto = autoCategory(s.name, s.amount, bank, self).category;
    // What a friend paid back doesn't count as spent.
    const back = Math.min(s.amount, paid.get(`${s.source}:${s.id}`) ?? 0);
    const net = s.amount - back;
    if (category !== "not_personal") paidBack += back;
    byCat.set(category, (byCat.get(category) ?? 0) + net);
    (items[category] ??= []).push({
      id: s.id,
      source: s.source,
      name: s.name?.trim() || "No name",
      date: s.date,
      amount: s.amount,
      card: s.cardId ? cardLabel(s.cardId) : null,
      how,
      person: looksLikePerson(s.name),
      paidBack: back,
      category,
      auto,
    });
    if (category === "not_personal") continue;
    if (s.cardId) {
      cardsTotal += net;
      byCardId.set(s.cardId, (byCardId.get(s.cardId) ?? 0) + net);
    } else upi += net;
  }
  // Newest first; the same day, largest first.
  for (const list of Object.values(items))
    list.sort((a, b) =>
      a.date === b.date ? b.amount - a.amount : a.date < b.date ? 1 : -1,
    );
  const kinds = { want: 0, need: 0, unsure: 0 };
  for (const [c, amount] of byCat) {
    const k = CATEGORY_KIND[c];
    if (k !== "skip") kinds[k] += amount;
  }
  return {
    month,
    total: cardsTotal + upi,
    byCategory: slices(
      [...byCat]
        .filter(([key]) => key !== "not_personal")
        .map(([key, amount]) => ({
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
    notPersonal: byCat.get("not_personal") ?? 0,
    paidBack,
    kinds,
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

/** `yyyy-mm-dd` plus `n` days. */
const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5)
    .toISOString()
    .slice(0, 10);

/**
 * A week, Monday to Sunday (owner, 30 Dec 2026: check spending weekly).
 * `back` 0 is this week up to today, 1 is last week.
 */
export function weekRange(today: string, back: number) {
  const day = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = addDays(today, -day - 7 * back);
  const to = back === 0 ? today : addDays(from, 6);
  return { from, to };
}

/** Days in a range, both ends counted. */
export const rangeDays = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5,
  ) + 1;

/**
 * Personal for some days: the month's Personal spread evenly over the
 * month the days end in.
 */
export const personalFor = (personal: number, from: string, to: string) =>
  Math.round((personal * rangeDays(from, to)) / daysInMonth(monthKey(to)));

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
  if (top) parts.push(`Most went to ${top.label} (${top.pct}%).`);
  return parts.join(" ");
}

/** What a spend counts as: what's left after friends paid it back. */
export const net = (i: SpendItem) => i.amount - i.paidBack;

/** Every spend that counts, Not personal left out. */
export function countedItems(now: MonthSpending): SpendItem[] {
  return (Object.entries(now.items) as [Category, SpendItem[]][])
    .filter(([c]) => c !== "not_personal")
    .flatMap(([, list]) => list)
    .filter((i) => net(i) > 0);
}

/**
 * A big one-off: a single spend of a tenth of Personal or more (owner, 31
 * Dec 2026), at least ₹2,000. Without a Personal, ₹5,000.
 */
export const bigLimit = (personal: number | null) =>
  personal && personal > 0 ? Math.max(2000, Math.round(personal * 0.1)) : 5000;

/** The big one-offs in these spends, biggest first. */
export function oneOffs(now: MonthSpending, limit: number) {
  const list = countedItems(now)
    .filter((i) => net(i) >= limit)
    .toSorted((a, b) => net(b) - net(a));
  return { list, total: list.reduce((t, i) => t + net(i), 0) };
}

/**
 * Spends to sort, biggest first: in Paid to people or Others, or put in a
 * category by a guess.
 */
export function toSort(now: MonthSpending): SpendItem[] {
  return countedItems(now)
    .filter(
      (i) =>
        i.category === "people" || i.category === "others" || i.how === "guess",
    )
    .toSorted((a, b) => net(b) - net(a));
}

/** Each category's amount, for comparing with another month. */
export function categoryAmounts(
  m: MonthSpending,
): Partial<Record<Category, number>> {
  return Object.fromEntries(m.byCategory.map((s) => [s.key, s.amount]));
}

// One name for a place that alerts spell many ways ("SwiggyLimited",
// "SWIGGYINSTAMARTGROCE", "CAS SWIGGY"). First match wins.
const PLACES: [RegExp, string][] = [
  [/instamart/i, "Swiggy Instamart"],
  [/swiggy/i, "Swiggy"],
  [/zomato/i, "Zomato"],
  [/amazon/i, "Amazon"],
  [/blink/i, "Blinkit"],
  [/zepto/i, "Zepto"],
  [/flipkart/i, "Flipkart"],
  [/myntra/i, "Myntra"],
  [/uber/i, "Uber"],
  [/\bola\b/i, "Ola"],
  [/rapido/i, "Rapido"],
  [/mmrda|metro/i, "Metro"],
  [/starbucks/i, "Starbucks"],
  [/tokai/i, "Blue Tokai"],
  [/district/i, "District"],
  [/mc ?donald/i, "McDonald's"],
  [/make ?my ?trip|ibibo|goibibo/i, "MakeMyTrip"],
  [/country ?delight/i, "Country Delight"],
  [/mr diy/i, "Mr DIY"],
];

/** A place's name for grouping, or the name as the alert gave it. */
export function placeName(name: string): string {
  return PLACES.find(([re]) => re.test(name))?.[1] ?? name.trim();
}

/** Where most money went, by place, biggest first. */
export function topPlaces(now: MonthSpending, n = 8) {
  const by = new Map<string, { name: string; amount: number; count: number }>();
  for (const i of countedItems(now)) {
    const name = placeName(i.name);
    const key = name.toLowerCase();
    const p = by.get(key) ?? { name, amount: 0, count: 0 };
    p.amount += net(i);
    p.count += 1;
    by.set(key, p);
  }
  return [...by.values()].sort((a, b) => b.amount - a.amount).slice(0, n);
}

/**
 * The month against the Personal you gave yourself on Budget (owner, 30
 * Dec 2026). Over it, the question is whether to raise Personal next month:
 * only if everyday spending went over and it was mostly needs. Big
 * one-offs don't count toward that (31 Dec 2026), wants can be cut, and
 * spends not sorted yet should be sorted first.
 */
export interface PersonalCheck {
  personal: number;
  spent: number;
  /** Spent minus Personal: above 0 is over. */
  over: number;
  /** Spent without the big one-offs. */
  everyday: number;
  oneOffTotal: number;
  oneOffCount: number;
  /** While the month runs: where it ends at this pace. */
  forecast: number | null;
  tone: "success" | "warning" | "danger";
  headline: string;
  /** What to do about it, or null when there's nothing to do. */
  advice: string | null;
  /** Raise Personal next month: the cut alone can't cover it. */
  raise: boolean;
  /** The want that took the most, to name in the advice. */
  topWant: Slice<Category> | null;
}

export function personalCheck(
  now: MonthSpending,
  personal: number,
  today: string,
  /** Off for picked dates: Personal is already for just those days. */
  pace = true,
  limit = bigLimit(personal),
): PersonalCheck {
  const spent = now.total;
  const over = spent - personal;
  const running = pace && monthKey(today) === now.month;
  const big = oneOffs(now, limit);
  const everyday = spent - big.total;
  // Wants, needs and not sorted, without the one-offs.
  const kinds = { ...now.kinds };
  for (const i of big.list) {
    const k = CATEGORY_KIND[i.category];
    if (k !== "skip") kinds[k] -= net(i);
  }
  const { want, need, unsure } = kinds;
  const topWant =
    now.byCategory.find((s) => CATEGORY_KIND[s.key] === "want") ?? null;
  const day = Number(today.slice(8, 10));
  const days = daysInMonth(now.month);
  const forecast =
    running && day >= 5 && day < days
      ? Math.round((everyday * days) / day) + big.total
      : null;
  const base = {
    personal,
    spent,
    over,
    everyday,
    oneOffTotal: big.total,
    oneOffCount: big.list.length,
    forecast,
    topWant,
  };
  const bigNote = big.list.length
    ? ` Big one-offs (${formatINR(big.total)}) aren't counted in this.`
    : "";
  if (over <= 0) {
    // While the month runs: on pace for the days gone, or ahead of it.
    const pacePoint = Math.round((personal * day) / days);
    const ahead = running && personal > 0 && everyday > pacePoint;
    return {
      ...base,
      tone:
        ahead || (forecast !== null && forecast > personal)
          ? "warning"
          : "success",
      headline: `${formatINR(-over)} left`,
      advice: ahead
        ? `Everyday spending is faster than the month. By today you'd be at about ${formatINR(pacePoint)}.`
        : null,
      raise: false,
    };
  }
  const headline = `Over by ${formatINR(over)}`;
  const dayOver = everyday - personal;
  if (dayOver <= 0)
    return {
      ...base,
      tone: "danger",
      headline,
      advice: `Everyday spending was ${formatINR(everyday)}, inside Personal. The rest came from ${big.list.length} big one-off${big.list.length === 1 ? "" : "s"} (${formatINR(big.total)}), so Personal can stay. Plan the next big one as a goal.`,
      raise: false,
    };
  if (unsure >= dayOver && unsure > want && unsure > need)
    return {
      ...base,
      tone: "danger",
      headline,
      advice: `${formatINR(unsure)} isn't sorted yet. Sort it to see if you can cut it.${bigNote}`,
      raise: false,
    };
  if (want >= dayOver)
    return {
      ...base,
      tone: "danger",
      headline,
      advice: `Everyday wants were ${formatINR(want)}${topWant ? `, most on ${topWant.label}` : ""}. Cutting ${formatINR(dayOver)} from them covers it, so Personal can stay.${bigNote}`,
      raise: false,
    };
  return {
    ...base,
    tone: "danger",
    headline,
    advice: `Most of the everyday spending was needs (${formatINR(need)}). Wants were only ${formatINR(want)}. If these don't come down, raise Personal by about ${formatINR(dayOver - want)}.${bigNote}`,
    raise: true,
  };
}
