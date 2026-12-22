// Wishlist (wants, its own tab): money wants written down so you can stop
// carrying them around. Worries (the old On my mind) stay in the table but
// aren't shown. Pure helpers; actions live in mind-actions.ts.

export type MindKind = "want" | "worry";
export type MindStatus = "open" | "handled" | "goal";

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
  /** Waited READY_DAYS or more, oldest first. */
  ready: MindItem[];
  /** Newer wants, oldest first (closest to ready on top). */
  cooling: MindItem[];
  /** Bought or made a goal, newest first. */
  past: MindItem[];
}

/** Wants only (worries are ignored), split by how long they've waited. */
export function wishlistGroups(
  items: MindItem[],
  today: string,
): WishlistGroups {
  const wants = items.filter((i) => i.kind === "want");
  const { open, done } = sortMind(wants);
  const oldest = open.toSorted((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  const isReady = (i: MindItem) => daysWaited(i, today) >= READY_DAYS;
  return {
    ready: oldest.filter(isReady),
    cooling: oldest.filter((i) => !isReady(i)),
    past: done,
  };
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
  const item = wishlistGroups(items, today).ready[0];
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
