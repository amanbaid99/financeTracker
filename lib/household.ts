import { formatINR } from "@/lib/format";
import { monthLabel, prevMonth } from "@/lib/spending";

// Household and the account with Mom (owner, 24 Dec 2026). Every log is a
// household_entries row. Spends (what you paid and what Mom paid) make the
// expense tracker; the balance says where you and Mom stand. Pure: no clock,
// no database.

/** The kinds you can log; "opening" was moved over once. */
export type LogKind = "spent" | "mom_paid" | "to_mom" | "deducted";

export type EntryKind =
  | "opening"
  | "spent"
  | "mom_paid"
  | "to_mom"
  | "deducted";

export interface HouseholdEntry {
  id: string;
  kind: EntryKind;
  amount: number;
  date: string;
  category: string | null;
  note: string | null;
  /** For a spend you paid: whether it goes against what's owed with Mom. */
  counts: boolean;
  /**
   * From the home card's alert emails (owner, 25 Dec 2026). Set on spends
   * not typed yet (`id` is "card:<transaction id>") and on ones typed since.
   */
  cardTxnId?: string | null;
}

/** What each kind is called on the Log sheet and in the list. */
export const KIND_LABEL: Record<EntryKind, string> = {
  opening: "Owed to Mom at the start",
  spent: "I paid",
  mom_paid: "Mom paid",
  to_mom: "Gave Mom money",
  deducted: "Took off her monthly money",
};

/** The kinds you can log (the opening amount was moved over once). */
export const LOG_KINDS: LogKind[] = ["spent", "mom_paid", "to_mom", "deducted"];

/** Ready-made types; the owner can type their own. */
export const HOUSEHOLD_TYPES = ["House", "Mom's", "Appliance"] as const;
/** Spends with no type yet (owner, 25 Dec 2026: shown in yellow). */
export const UNSORTED = "Unallocated";

/** A household expense, whoever paid: what the breakdown counts. */
export const isSpend = (e: HouseholdEntry) =>
  e.kind === "spent" || e.kind === "mom_paid";

/** Has a type (spends) or not (money between you and Mom). */
export const hasType = (k: EntryKind) => k === "spent" || k === "mom_paid";

/**
 * Where you and Mom stand: positive when Mom owes you (it's taken off her
 * monthly money), negative when you owe Mom.
 */
export function momBalance(entries: HouseholdEntry[]): number {
  let b = 0;
  for (const e of entries) {
    if (e.kind === "spent") b += e.counts ? e.amount : 0;
    else if (e.kind === "to_mom") b += e.amount;
    else b -= e.amount; // opening, mom_paid, deducted
  }
  return b;
}

/** "You owe Mom ₹53,765", "Mom owes you ₹4,200" or "All square". */
export function balanceText(b: number): string {
  if (b < 0) return `You owe Mom ${formatINR(-b)}`;
  if (b > 0) return `Mom owes you ${formatINR(b)}`;
  return "All square";
}

/** "Count with Mom" starts on while you owe her, off once you're square. */
export const countsByDefault = (b: number) => b < 0;

/** What a new log would leave the balance at, for the sheet's preview. */
export function balanceAfter(
  b: number,
  e: Pick<HouseholdEntry, "kind" | "amount" | "counts">,
): number {
  return (
    b + momBalance([{ ...e, id: "", date: "", category: null, note: null }])
  );
}

const typeOf = (l: HouseholdEntry) => l.category?.trim() || UNSORTED;
const monthOf = (date: string) => date.slice(0, 7);
const sum = (xs: { amount: number }[]) => xs.reduce((t, x) => t + x.amount, 0);

/** Types to offer: the ready-made ones, then your own, most used first. */
export function householdTypes(entries: HouseholdEntry[]): string[] {
  const own = new Map<string, number>();
  for (const l of entries) {
    const c = l.category?.trim();
    if (!c || HOUSEHOLD_TYPES.some((t) => t.toLowerCase() === c.toLowerCase()))
      continue;
    own.set(c, (own.get(c) ?? 0) + 1);
  }
  const mine = [...own.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([c]) => c);
  return [...HOUSEHOLD_TYPES, ...mine];
}

export interface TypeTotal {
  type: string;
  amount: number;
  count: number;
  /** Share of the period's total, 0 to 1. */
  share: number;
}

function byType(logs: HouseholdEntry[]): TypeTotal[] {
  const total = sum(logs);
  const m = new Map<string, { amount: number; count: number }>();
  for (const l of logs) {
    const t = typeOf(l);
    const cur = m.get(t) ?? { amount: 0, count: 0 };
    m.set(t, { amount: cur.amount + l.amount, count: cur.count + 1 });
  }
  return [...m.entries()]
    .map(([type, v]) => ({
      type,
      ...v,
      share: total > 0 ? v.amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount || a.type.localeCompare(b.type));
}

/** How many months the trend and the average look back, this one included. */
export const TREND_MONTHS = 6;

export interface HouseholdSummary {
  thisMonth: number;
  lastMonth: number;
  /**
   * Average of the full months before this one, up to 5, counting only
   * months since the first log. Null with no full month yet.
   */
  average: number | null;
  total: number;
  count: number;
  /** Oldest first, ending with this month. */
  months: { month: string; label: string; amount: number }[];
  typesThisMonth: TypeTotal[];
  typesRecent: TypeTotal[];
  /** One short line for the top of the page. */
  note: string;
}

export function householdSummary(
  entries: HouseholdEntry[],
  today: string,
): HouseholdSummary {
  const logs = entries.filter(isSpend);
  const now = monthOf(today);
  const keys: string[] = [now];
  while (keys.length < TREND_MONTHS) keys.unshift(prevMonth(keys[0]));
  const inMonth = (m: string) => logs.filter((l) => monthOf(l.date) === m);
  const months = keys.map((m) => ({
    month: m,
    label: monthLabel(m).split(" ")[0].slice(0, 3),
    amount: sum(inMonth(m)),
  }));
  const thisMonth = months[months.length - 1].amount;
  const lastMonth = months[months.length - 2].amount;

  const first = logs.reduce<string | null>(
    (f, l) => (f === null || l.date < f ? l.date : f),
    null,
  );
  const full = first
    ? months.slice(0, -1).filter((m) => m.month >= monthOf(first))
    : [];
  const average = full.length ? Math.round(sum(full) / full.length) : null;

  const recent = logs.filter((l) => monthOf(l.date) >= keys[0]);
  const s: Omit<HouseholdSummary, "note"> = {
    thisMonth,
    lastMonth,
    average,
    total: sum(logs),
    count: logs.length,
    months,
    typesThisMonth: byType(inMonth(now)),
    typesRecent: byType(recent),
  };
  return { ...s, note: householdNote(s) };
}

function householdNote(s: Omit<HouseholdSummary, "note">): string {
  if (s.count === 0) return "Nothing logged yet. Log your first home expense.";
  const top = s.typesThisMonth[0];
  const where =
    top && top.type !== UNSORTED ? ` Most went on ${top.type}.` : "";
  if (s.average === null)
    return where.trim() || `${formatINR(s.thisMonth)} this month.`;
  const diff = s.thisMonth - s.average;
  const vs =
    Math.abs(diff) < Math.max(100, s.average * 0.05)
      ? "about your usual month"
      : diff > 0
        ? `${formatINR(diff)} more than your usual month`
        : `${formatINR(-diff)} less than your usual month`;
  return `${formatINR(s.thisMonth)} so far this month, ${vs}.${where}`;
}

export interface MonthDetail {
  month: string;
  label: string;
  /** Spends, whoever paid. */
  total: number;
  /** What Mom paid of it. */
  momPaid: number;
  types: TypeTotal[];
  /** Every log in the month (spends and money with Mom), newest first. */
  entries: HouseholdEntry[];
}

/** One month: its spends by type, and every log in it. */
export function monthDetail(
  entries: HouseholdEntry[],
  month: string,
): MonthDetail {
  const all = entries
    .filter((l) => l.kind !== "opening" && monthOf(l.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date));
  const spends = all.filter(isSpend);
  return {
    month,
    label: monthLabel(month),
    total: sum(spends),
    momPaid: sum(spends.filter((e) => e.kind === "mom_paid")),
    types: byType(spends),
    entries: all,
  };
}

/** Months to switch between: this month and every month with a log, newest first. */
export function householdMonths(
  entries: HouseholdEntry[],
  today: string,
): string[] {
  const set = new Set([
    monthOf(today),
    ...entries.filter((e) => e.kind !== "opening").map((l) => monthOf(l.date)),
  ]);
  return [...set].sort().reverse();
}
