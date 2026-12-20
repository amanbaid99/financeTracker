// On my mind (worries, on Goals) and Wishlist (wants, its own tab): money
// thoughts written down so you can stop carrying them around. Pure helpers;
// actions live in mind-actions.ts.

import { formatINR } from "./format";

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

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A few plain sentences about your wants for the top of Wishlist. Worked
 * out here from your notes, Personal and the goals you made, never by AI.
 * At most four sentences.
 */
export function wishlistSummary(
  items: MindItem[],
  personal: number,
  today: string,
): string[] {
  const wants = items.filter((i) => i.kind === "want");
  const open = wants.filter((i) => i.status === "open");
  const madeGoals = wants.filter((i) => i.status === "goal").length;
  const goalsLine =
    madeGoals > 0
      ? `${madeGoals === 1 ? "One want has" : `${madeGoals} wants have`} become a goal so far.`
      : null;
  if (open.length === 0)
    return [
      "Nothing on your wishlist right now. When you catch yourself wanting something, add it here.",
      ...(goalsLine ? [goalsLine] : []),
    ];

  const out: string[] = [
    open.length === 1
      ? "You have one thing on your wishlist."
      : `You have ${open.length} things on your wishlist.`,
  ];

  const priced = open.filter((i) => i.price);
  const total = priced.reduce((s, i) => s + (i.price ?? 0), 0);
  if (priced.length === 0) {
    out.push(
      "None has a price yet. Add a rough one to see how it fits your budget.",
    );
  } else {
    const size = personalMonths(total, personal);
    const what =
      priced.length === open.length
        ? open.length === 1
          ? "It costs"
          : "Together they come to"
        : `The ${priced.length === 1 ? "one" : priced.length} with a price ${priced.length === 1 ? "costs" : "come to"}`;
    out.push(`${what} ${formatINR(total)}${size ? `, ${lower(size)}` : ""}.`);
  }

  // Wants that last are the ones worth planning for; new ones often fade.
  const oldest = open.toSorted((a, b) => a.addedOn.localeCompare(b.addedOn))[0];
  const age = daysBetween(oldest.addedOn, today);
  if (age >= 30)
    out.push(
      `${upper(oldest.text)} has been here ${howLong(age)}. If you still want it, it may be worth making it a goal.`,
    );
  else
    out.push(
      `${open.length === 1 ? "It's" : "Everything here is"} fairly new. Give it a few weeks: the wants that stay are the ones worth planning for.`,
    );

  if (goalsLine) out.push(goalsLine);

  if (priced.length >= 2) {
    const smallest = priced.toSorted(
      (a, b) => (a.price ?? 0) - (b.price ?? 0),
    )[0];
    out.push(
      `The easiest to get is ${smallest.text} at ${formatINR(smallest.price!)}.`,
    );
  }
  return out.slice(0, 4);
}
