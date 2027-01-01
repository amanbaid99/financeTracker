// The Splitter (owner, 1 Jan 2027): shared ledgers with people. Pure maths
// and checks; no database, no clock.
//
// Amounts are stored from the owner's side: `paid_by` is "owner" or
// "member", and `ownerShare` is the owner's part of an expense. A member
// sees everything flipped to their own side ("you" and "them").

export type Side = "owner" | "member";

export interface SplitPerson {
  id: string;
  name: string;
  memberEmail: string | null;
  /** The owner's first name, as the member sees it. */
  ownerName: string;
  /** The share link's token (owner only), or null when there's none. */
  shareToken?: string | null;
}

export interface SplitEntry {
  id: string;
  personId: string;
  kind: "expense" | "settle";
  note: string;
  amount: number;
  paidBy: Side;
  /** The owner's share of an expense; null for settle. */
  ownerShare: number | null;
  date: string;
  spend: { source: "card" | "bank"; id: string } | null;
  /** Who added it: the owner or the member. */
  by: Side;
}

/** What one entry moves: positive means the member owes the owner more. */
export function entryEffect(
  e: Pick<SplitEntry, "kind" | "amount" | "paidBy" | "ownerShare">,
): number {
  if (e.kind === "settle") return e.paidBy === "member" ? -e.amount : e.amount;
  const share = e.ownerShare ?? 0;
  return e.paidBy === "owner" ? e.amount - share : -share;
}

/** The balance: positive, the member owes the owner; negative, the other way. */
export function balance(entries: SplitEntry[]): number {
  return entries.reduce((t, e) => t + entryEffect(e), 0);
}

/** The other side. */
export const other = (s: Side): Side => (s === "owner" ? "member" : "owner");

/** How an expense is split, from the viewer's side. */
export type SplitMode = "half" | "all_mine" | "all_theirs" | "custom";

/**
 * The owner's share from a form filled on `viewer`'s side. `myShare` is
 * only read for "custom". Returns null when the custom share is out of range.
 */
export function ownerShareFrom(
  amount: number,
  mode: SplitMode,
  viewer: Side,
  myShare?: number | null,
): number | null {
  let mine: number;
  if (mode === "half") {
    // An odd rupee goes to the viewer, so the halves add up.
    mine = Math.ceil(amount / 2);
  } else if (mode === "all_mine") mine = amount;
  else if (mode === "all_theirs") mine = 0;
  else {
    if (myShare == null || !Number.isInteger(myShare)) return null;
    if (myShare < 0 || myShare > amount) return null;
    mine = myShare;
  }
  return viewer === "owner" ? mine : amount - mine;
}

/** The viewer's share of an expense. */
export function myShare(
  e: Pick<SplitEntry, "amount" | "ownerShare">,
  viewer: Side,
): number {
  const o = e.ownerShare ?? 0;
  return viewer === "owner" ? o : e.amount - o;
}

/** The balance from the viewer's side: positive, they owe you. */
export function balanceFor(entries: SplitEntry[], viewer: Side): number {
  const b = balance(entries);
  return viewer === "owner" ? b : -b;
}

/** One line for an entry, from the viewer's side, e.g. "You paid ₹1,800". */
export function whoPaid(
  e: SplitEntry,
  viewer: Side,
  otherName: string,
): string {
  const you = e.paidBy === viewer;
  if (e.kind === "settle")
    return you ? `You paid ${otherName}` : `${otherName} paid you`;
  return you ? "You paid" : `${otherName} paid`;
}

/**
 * What an entry means for the viewer: "you lent ₹900" (positive, they owe
 * you for it) or "you owe ₹900" (negative).
 */
export function effectFor(e: SplitEntry, viewer: Side): number {
  const x = entryEffect(e);
  return viewer === "owner" ? x : -x;
}

// ---------------------------------------------------------------------------
// Text to entries: what the AI reads out of "dinner 1800 I paid half each"
// is checked here before anyone sees it. The AI never does the maths: it
// only says who paid, how it's split and the numbers from the text.

export interface Draft {
  kind: "expense" | "settle";
  note: string;
  amount: number;
  /** Who paid, from the writer's side. */
  paidBy: "me" | "them";
  mode: SplitMode;
  /** The writer's share when mode is custom. */
  myShare: number | null;
  /** yyyy-mm-dd; today when the text names no date. */
  date: string;
}

/** Email addresses, phone and card numbers out of text before it goes to AI. */
export function scrubForAi(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/\b\d(?:[ -]?\d){11,18}\b/g, "[number]")
    .replace(/(?:\+?91[ -]?)?\b[6-9]\d{9}\b/g, "[phone]")
    .slice(0, 600);
}

/** Every number written in the text, with Indian commas and k ("1.8k") read. */
export function numbersIn(text: string): Set<number> {
  const out = new Set<number>();
  for (const m of text.matchAll(
    /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|l|lakh|lakhs)?\b/gi,
  )) {
    const n = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    const unit = (m[2] ?? "").toLowerCase();
    const mult =
      unit === "k" || unit === "thousand"
        ? 1000
        : unit.startsWith("l")
          ? 100000
          : 1;
    out.add(Math.round(n * mult));
  }
  return out;
}

const MODES: SplitMode[] = ["half", "all_mine", "all_theirs", "custom"];

/**
 * Drafts from the AI's JSON, kept only when every amount is in the text and
 * the split adds up. `today` fills a missing or odd date.
 */
export function checkDrafts(
  json: unknown,
  text: string,
  today: string,
): Draft[] {
  const list = (json as { entries?: unknown[] } | null)?.entries;
  if (!Array.isArray(list)) return [];
  const nums = numbersIn(text);
  const out: Draft[] = [];
  for (const raw of list.slice(0, 10)) {
    const r = raw as Record<string, unknown>;
    const amount = Number(r.amount);
    if (
      !Number.isInteger(amount) ||
      amount < 1 ||
      amount > 1e8 ||
      !nums.has(amount)
    )
      continue;
    const kind =
      r.kind === "settle" ? "settle" : r.kind === "expense" ? "expense" : null;
    const paidBy =
      r.paid_by === "me" ? "me" : r.paid_by === "them" ? "them" : null;
    if (!kind || !paidBy) continue;
    let mode: SplitMode = "half";
    let share: number | null = null;
    if (kind === "expense") {
      if (!MODES.includes(r.split as SplitMode)) continue;
      mode = r.split as SplitMode;
      if (mode === "custom") {
        share = Number(r.my_share);
        if (
          !Number.isInteger(share) ||
          share < 0 ||
          share > amount ||
          !nums.has(share)
        ) {
          // "I owe 300 of it" names the other share sometimes: accept either.
          const theirs = Number(r.their_share);
          if (
            Number.isInteger(theirs) &&
            theirs >= 0 &&
            theirs <= amount &&
            nums.has(theirs)
          )
            share = amount - theirs;
          else continue;
        }
      }
    }
    const note =
      typeof r.note === "string" && r.note.trim()
        ? r.note.trim().replace(/\s+/g, " ").slice(0, 80)
        : kind === "settle"
          ? "Settled up"
          : "Expense";
    const d =
      typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date)
        ? r.date
        : today;
    // Nothing from the future, nothing older than a year.
    const date =
      d > today || d < `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`
        ? today
        : d;
    out.push({ kind, note, amount, paidBy, mode, myShare: share, date });
  }
  return out;
}

/** The prompt for reading text into drafts. No names or amounts from the app. */
export function draftPrompt(text: string, today: string): string {
  return [
    "You read short notes two people write about money they share, like a bill-splitting app.",
    `Today is ${today}. The writer is "me"; the other person is "them".`,
    "Turn the note into entries. Reply with JSON only, like:",
    '{"entries":[{"kind":"expense","note":"Dinner","amount":1800,"paid_by":"me","split":"half","my_share":null,"date":"2027-01-01"}]}',
    "kind: expense (something bought) or settle (money paid back to the other person).",
    "paid_by: me or them.",
    "split (expense only): half, all_mine (only the writer's), all_theirs (all for the other person), or custom.",
    "my_share: the writer's share in rupees, only for custom.",
    "note: 2 to 5 words naming what it was, no names of people.",
    "date: yyyy-mm-dd; use today when the note doesn't say. 'yesterday' is the day before today.",
    "Only use numbers written in the note. Never calculate new amounts. If unsure, leave the entry out.",
    "",
    `Note: ${text}`,
  ].join("\n");
}

/** A draft as an entry, from the writer's side. */
export function draftToEntry(
  d: Draft,
  viewer: Side,
): Pick<
  SplitEntry,
  "kind" | "note" | "amount" | "paidBy" | "ownerShare" | "date"
> {
  const paidBy: Side = d.paidBy === "me" ? viewer : other(viewer);
  return {
    kind: d.kind,
    note: d.note,
    amount: d.amount,
    paidBy,
    ownerShare:
      d.kind === "settle"
        ? null
        : ownerShareFrom(d.amount, d.mode, viewer, d.myShare),
    date: d.date,
  };
}

// ---------------------------------------------------------------------------
// Matching the owner's card and UPI spends.

export interface SpendLite {
  source: "card" | "bank";
  id: string;
  name: string;
  amount: number;
  date: string;
}

const dayNo = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 864e5;

/**
 * The owner's spends that could be this entry: same amount (within ₹1),
 * up to 3 days either side, not tagged yet. Closest date first.
 */
export function matchingSpends(
  entry: { amount: number; date: string },
  spends: SpendLite[],
  tagged: Set<string>,
): SpendLite[] {
  return spends
    .filter(
      (s) =>
        !tagged.has(`${s.source}:${s.id}`) &&
        Math.abs(s.amount - entry.amount) <= 1 &&
        Math.abs(dayNo(s.date) - dayNo(entry.date)) <= 3,
    )
    .sort(
      (a, b) =>
        Math.abs(dayNo(a.date) - dayNo(entry.date)) -
        Math.abs(dayNo(b.date) - dayNo(entry.date)),
    )
    .slice(0, 3);
}
