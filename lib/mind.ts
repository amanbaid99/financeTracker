// Wishlist (wants, its own tab): money wants written down so you can stop
// carrying them around. Worries (the old On my mind) stay in the table but
// aren't shown. Pure helpers; actions live in mind-actions.ts.

export type MindKind = "want" | "worry";
/** handled is "Bought" on Wishlist; skipped is "Don't want it". */
export type MindStatus = "open" | "handled" | "goal" | "skipped";

/** The one-tap type of a want, so past buys can be compared. */
export const WANT_CATEGORIES = [
  { id: "gadget", label: "Gadget", plural: "gadgets" },
  { id: "clothes", label: "Clothes", plural: "clothes buys" },
  { id: "home", label: "Home", plural: "things for home" },
  { id: "trip", label: "Trip or outing", plural: "trips and outings" },
  { id: "hobby", label: "Hobby", plural: "hobby buys" },
  { id: "other", label: "Other", plural: "other buys" },
] as const;
export type WantCategory = (typeof WANT_CATEGORIES)[number]["id"];
export const isWantCategory = (v: unknown): v is WantCategory =>
  WANT_CATEGORIES.some((c) => c.id === v);

/** Words in a want's name that suggest its type. First match wins. */
const CATEGORY_WORDS: [RegExp, WantCategory][] = [
  [
    /\b(phone|iphone|pixel|laptop|macbook|ipad|tablet|kindle|watch|airpods|earbuds|headphones?|speaker|camera|console|ps5|playstation|xbox|switch|monitor|keyboard|mouse|tv|drone|charger|gadget|smartwatch)\b/i,
    "gadget",
  ],
  [
    /\b(shoes?|sneakers?|jacket|shirts?|t-?shirts?|jeans|dress|kurta|saree|hoodie|coat|clothes|trousers|suit|bag|wallet|sunglasses|belt|perfume)\b/i,
    "clothes",
  ],
  [
    /\b(sofa|couch|bed|mattress|chair|table|desk|lamp|curtains?|rug|carpet|fridge|ac|air ?conditioner|purifier|microwave|oven|mixer|washing machine|vacuum|furniture|decor|plants?|shelf|cupboard|wardrobe)\b/i,
    "home",
  ],
  [
    /\b(trip|travel|holiday|vacation|flight|hotel|stay|weekend|goa|ladakh|concert|show|tickets?|dinner|outing|getaway|trek)\b/i,
    "trip",
  ],
  [
    /\b(guitar|piano|keyboard|drums?|ukulele|violin|bike|cycle|bicycle|gym|dumbbells?|yoga|books?|paint|canvas|lego|board ?game|games?|fishing|golf|racket|football|cricket|camping|tent|course|class|lessons?)\b/i,
    "hobby",
  ],
];

/** The type a want's name suggests, or null if nothing fits. */
export function guessWantCategory(text: string): WantCategory | null {
  for (const [re, id] of CATEGORY_WORDS) if (re.test(text)) return id;
  return null;
}

export interface MindItem {
  id: string;
  text: string;
  kind: MindKind;
  price: number | null;
  fix: string | null;
  status: MindStatus;
  createdAt: string;
  /** The day it was added, yyyy-mm-dd in IST. */
  addedOn: string;
  category: WantCategory;
  /** A bought want: worth it (true), not (false), not answered (null). */
  worth: boolean | null;
  /** The day it left the list, yyyy-mm-dd in IST. Null while open. */
  doneOn: string | null;
}

/**
 * How a want's price compares with a month of Personal money, e.g.
 * "About 2 months of Personal". Null when there's no price or no Personal.
 */
export function personalMonths(
  price: number | null,
  personal: number,
): string | null {
  if (!price || price <= 0 || personal <= 0) return null;
  const months = price / personal;
  if (months < 0.25) return "A small part of one month's Personal";
  if (months < 0.75) return "About half a month of Personal";
  if (months < 1.5) return "About a month of Personal";
  if (months < 24) return `About ${Math.round(months)} months of Personal`;
  return `About ${Math.round(months / 12)} years of Personal`;
}

/** Open items first (newest on top), then the ones you've dealt with. */
export function sortMind(items: MindItem[]): {
  open: MindItem[];
  done: MindItem[];
} {
  const newest = (a: MindItem, b: MindItem) =>
    b.createdAt.localeCompare(a.createdAt);
  return {
    open: items.filter((i) => i.status === "open").toSorted(newest),
    done: items.filter((i) => i.status !== "open").toSorted(newest),
  };
}

const DAY = 86_400_000;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** "5 days", "3 weeks", "2 months", "a year". */
export function howLong(days: number): string {
  const n = (count: number, one: string, many: string) =>
    count === 1 ? one : `${count} ${many}`;
  if (days < 14) return n(Math.max(1, days), "a day", "days");
  if (days < 60) return n(Math.round(days / 7), "a week", "weeks");
  if (days < 365) return n(Math.round(days / 30), "a month", "months");
  return n(Math.round(days / 365), "a year", "years");
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A want that has stayed this long is ready to plan for (owner, 22 Dec
 * 2026). Newer ones are cooling off: many fade on their own.
 */
export const READY_DAYS = 30;

export interface WishlistGroups {
  /** Waited READY_DAYS or more, cheapest first. */
  ready: MindItem[];
  /** Newer wants, cheapest first. */
  cooling: MindItem[];
  /** Bought, made a goal or skipped, newest first. */
  past: MindItem[];
}

/** Cheapest first (owner, 22 Dec 2026), no price last, then oldest first. */
function byPrice(a: MindItem, b: MindItem): number {
  if (a.price !== b.price) {
    if (a.price === null) return 1;
    if (b.price === null) return -1;
    return a.price - b.price;
  }
  return a.createdAt.localeCompare(b.createdAt);
}

/** Wants only (worries are ignored), split by how long they've waited. */
export function wishlistGroups(
  items: MindItem[],
  today: string,
): WishlistGroups {
  const wants = items.filter((i) => i.kind === "want");
  const { open, done } = sortMind(wants);
  const cheapest = open.toSorted(byPrice);
  const isReady = (i: MindItem) => daysWaited(i, today) >= READY_DAYS;
  return {
    ready: cheapest.filter(isReady),
    cooling: cheapest.filter((i) => !isReady(i)),
    past: done,
  };
}

/**
 * Open wants in one card per type (owner, 25 Dec 2026), all simply wants
 * to buy: cheapest first inside a card, cards in the order of their first
 * want.
 */
export function wishlistByCategory(
  items: MindItem[],
): { id: WantCategory; label: string; items: MindItem[] }[] {
  const open = sortMind(items.filter((i) => i.kind === "want")).open.toSorted(
    byPrice,
  );
  const map = new Map<WantCategory, MindItem[]>();
  for (const i of open) {
    const list = map.get(i.category);
    if (list) list.push(i);
    else map.set(i.category, [i]);
  }
  return [...map].map(([id, list]) => ({
    id,
    label: WANT_CATEGORIES.find((c) => c.id === id)!.label,
    items: list,
  }));
}

/** Whole days since the want was added (never below 0). */
export function daysWaited(item: MindItem, today: string): number {
  return Math.max(0, daysBetween(item.addedOn, today));
}

/**
 * The small line under a want: how long it has waited, then its price
 * against a month of Personal. "Waited 6 weeks · about 2 months of
 * Personal", "Added today · no price yet".
 */
export function wantDetail(
  item: MindItem,
  personal: number,
  today: string,
): string {
  const days = daysWaited(item, today);
  const when =
    days >= READY_DAYS
      ? `Waited ${howLong(days)}`
      : days === 0
        ? "Added today"
        : days === 1
          ? "Added yesterday"
          : `Added ${howLong(days)} ago`;
  const size = item.price
    ? personalMonths(item.price, personal)
    : "No price yet";
  return size ? `${when} · ${lower(size)}` : when;
}

export interface WishlistTotals {
  /** Open wants. */
  count: number;
  /** Sum of the open wants that have a price. */
  total: number;
  /** Open wants with no price yet. */
  unpriced: number;
  /** The total against a month of Personal, or null. */
  size: string | null;
}

/** The figures on top of Wishlist. Worked out here, never by AI. */
export function wishlistTotals(
  items: MindItem[],
  personal: number,
): WishlistTotals {
  const open = items.filter((i) => i.kind === "want" && i.status === "open");
  const total = open.reduce((s, i) => s + (i.price ?? 0), 0);
  return {
    count: open.length,
    total,
    unpriced: open.filter((i) => !i.price).length,
    size: personalMonths(total, personal),
  };
}

/**
 * The one hint on top: the want that has waited longest, once it has
 * waited READY_DAYS. Null while everything is still cooling off.
 */
export function wishlistNudge(
  items: MindItem[],
  today: string,
): { item: MindItem; text: string } | null {
  const item = wishlistGroups(items, today).ready.toSorted((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  )[0];
  if (!item) return null;
  return {
    item,
    text: `${upper(item.text)} has waited ${howLong(daysWaited(item, today))}. Still want it?`,
  };
}

/** New goal filled in from a want; saving it moves the want to Past wants. */
export function goalFromWant(item: MindItem): string {
  return `/goals/new?${new URLSearchParams({
    name: item.text.trim().slice(0, 60),
    ...(item.price ? { target: String(item.price) } : {}),
    from: item.id,
  })}`;
}

/** Patterns need at least this many rated buys before the app speaks. */
export const ADVICE_MIN = 3;

export type Verdict = "yes" | "no" | "mixed";

export interface WantAdvice {
  verdict: Verdict;
  /** "Past you says: likely worth it." */
  headline: string;
  /** One line per pattern with enough history, e.g. "You found 3 of 4 gadgets worth it." */
  lines: string[];
}

/**
 * What your past buys say about a want (owner, 22 Dec 2026). Worked out
 * here from wants you bought and rated, never by AI: by type, by how long
 * you waited, and by price against Personal. A pattern counts only with
 * ADVICE_MIN rated buys behind it; with none, there's no advice.
 */
export function wantAdvice(
  want: { category: WantCategory; price: number | null; days: number },
  items: MindItem[],
  personal: number,
): WantAdvice | null {
  const rated = items.filter(
    (i) =>
      i.kind === "want" &&
      i.status === "handled" &&
      i.worth !== null &&
      i.doneOn !== null,
  );
  const found: { worth: number; of: number; line: (w: string) => string }[] =
    [];
  const add = (group: MindItem[], line: (w: string) => string) => {
    if (group.length < ADVICE_MIN) return;
    const worth = group.filter((i) => i.worth).length;
    found.push({ worth, of: group.length, line });
  };
  const share = (worth: number, of: number) => `${worth} of ${of}`;

  const type = WANT_CATEGORIES.find((c) => c.id === want.category)!;
  add(
    rated.filter((i) => i.category === want.category),
    (w) => `You found ${w} ${type.plural} worth it.`,
  );

  const waited = (i: MindItem) => daysBetween(i.addedOn, i.doneOn!);
  if (want.days >= READY_DAYS)
    add(
      rated.filter((i) => waited(i) >= READY_DAYS),
      (w) => `Things you waited a month or more for: worth it ${w} times.`,
    );
  else
    add(
      rated.filter((i) => waited(i) < READY_DAYS),
      (w) => `Things you bought within a month: worth it ${w} times.`,
    );

  if (want.price && personal > 0) {
    const big = (p: number | null) => (p ?? 0) >= personal / 2;
    if (big(want.price))
      add(
        rated.filter((i) => i.price && big(i.price)),
        (w) => `Buys of half a month of Personal or more: worth it ${w} times.`,
      );
    else
      add(
        rated.filter((i) => i.price && !big(i.price)),
        (w) => `Smaller buys: worth it ${w} times.`,
      );
  }

  if (found.length === 0) return null;
  const avg = found.reduce((s, f) => s + f.worth / f.of, 0) / found.length;
  const verdict: Verdict = avg >= 2 / 3 ? "yes" : avg <= 1 / 3 ? "no" : "mixed";
  return {
    verdict,
    headline:
      verdict === "yes"
        ? "Past you says: likely worth it."
        : verdict === "no"
          ? "Past you says: maybe skip this one."
          : "Past you is split on this one.",
    lines: found.map((f) => f.line(share(f.worth, f.of))),
  };
}
