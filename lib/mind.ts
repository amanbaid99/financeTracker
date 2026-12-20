// On my mind: wants and worries about money, written down so you can stop
// carrying them around. Pure helpers; actions live in mind-actions.ts.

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
