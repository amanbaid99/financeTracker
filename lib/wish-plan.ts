// Wishlist as a buying plan (owner, 26 Dec 2026). Pure: callers pass today
// and every number in. Worked out by fixed rules, never by AI.
//
// - This month: small wants that fit in the Personal left till the next
//   salary (each on its own: "enough for one of these").
// - The Wishlist pot: one amount off Personal each month (a Budget line),
//   paying for the other small wants one at a time in priority order, so
//   each gets a month. Buy one out of order and the rest move later.
// - Big wants (more than half a month of Personal) wait for the emergency
//   fund, then come from the pot. The money the emergency fund frees goes
//   to the next goals, not to wants: the plan shows wants against goals.

import { addMonths, monthsBetween } from "./dates";
import { nextPayday, payWindow, paydayAfter } from "./payday";
import { formatINR, formatINRCompact } from "./format";
import { daysWaited, howLong, wantAdvice, type MindItem } from "./mind";

export const POT_LINE_ID = "wishlist-pot";
export const POT_LINE_NAME = "Wishlist pot";
/** Months the plan looks ahead before saying "not within 10 years". */
const HORIZON = 120;
const WORK_DAYS = 22;

export type WishTone = "success" | "warning" | "danger" | "info" | "plan";

export interface EmergencyInfo {
  name: string;
  current: number;
  aim: number;
  /** What it gets a month until it's full (Required, else your SIPs). */
  monthly: number;
  /** When it's full at that pace, or null when that can't be told. */
  fullBy: string | null;
  reached: boolean;
}

export interface WishPlanInput {
  /** Every want, open and past (past ones feed the advice). */
  items: MindItem[];
  /** Personal a month, after the pot. */
  personal: number;
  /** Salary a month from the budget. */
  salary: number;
  today: string;
  /** The latest salary from the bank emails, or null. */
  lastSalary: string | null;
  /** Personal-type spending since the last salary (cards and UPI). */
  spentSinceSalary: number;
  /** Average spending a month over the last 3 months, or null. */
  avgSpend: number | null;
  /** The pot: its amount a month (0: none) and what's in it now. */
  pot: { amount: number; balance: number; since: string | null };
  emergency: EmergencyInfo | null;
  /** The next goals by the Goals order, emergency fund left out. */
  nextGoals: string[];
}

export interface WishWay {
  title: string;
  when: string;
  cost: string;
  tone: WishTone;
}

export interface WishRow {
  item: MindItem;
  bucket: BucketKey;
  /** Where the money comes from, when bought now. */
  source: "month" | "pot";
  verdict: string;
  tone: WishTone;
  facts: string[];
  figures: { personal: string; work: string; waited: string } | null;
  /** Options with their cost, for wants over half a month of Personal. */
  ways: WishWay[] | null;
}

export type BucketKey = "small" | "save" | "big" | "noprice";

/** Small wants: up to this, one a month from Personal (owner, 26 Dec 2026). */
export const SMALL_MAX = 5000;
/** Save for it: up to this from the pot. Above it: a big buy. */
export const SAVE_MAX = 10000;

export interface WishBucket {
  key: BucketKey;
  title: string;
  note: string;
  hint: string | null;
  /** good: a go-ahead (green); note: a heads-up (amber). */
  hintTone: "good" | "note";
  rows: WishRow[];
}

export interface WishPlan {
  left: number;
  spent: number;
  nextSalary: string;
  daysToSalary: number;
  perDay: number | null;
  /** The pot amount the app suggests, and why. */
  suggestion: { amount: number; basis: string };
  ladder: { title: string; sub: string }[];
  buckets: WishBucket[];
  total: number;
  count: number;
  unpriced: number;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
/** "Feb 2027". */
export const monthLabel = (iso: string) =>
  `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
/** "29 Dec". */
const dayLabel = (iso: string) =>
  `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const floor500 = (n: number) => Math.floor(n / 500) * 500;
const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** The next salary: the next payday (lib/payday.ts). */
export const nextSalaryDate = nextPayday;

/** The window the Personal left is counted in: last salary to the next. */
export const salaryWindow = payWindow;

/**
 * The pot amount to suggest: what's usually left of Personal (Personal less
 * the average spend of the last 3 months), rounded down to ₹500, between
 * ₹500 and half of Personal. With no history, a tenth of Personal.
 */
export function potSuggestion(
  personal: number,
  avgSpend: number | null,
): { amount: number; basis: string } {
  const cap = Math.max(500, floor500(personal / 2));
  if (avgSpend === null || personal <= 0) {
    return {
      amount: Math.min(cap, Math.max(500, floor500(personal / 10))),
      basis: "No spending history yet, so a tenth of your Personal.",
    };
  }
  const leftover = personal - avgSpend;
  return {
    amount: Math.min(cap, Math.max(500, floor500(leftover))),
    basis:
      leftover > 0
        ? `You usually spend about ${formatINR(avgSpend)} of your ${formatINR(personal)} Personal.`
        : `You usually spend all of your Personal (about ${formatINR(avgSpend)} a month), so start small.`,
  };
}

/** Days a want needs to sit before it's a yes: longer for bigger things. */
export function coolingDays(price: number, personal: number): number {
  if (price <= 5000) return 2;
  if (price <= personal / 2) return 7;
  return 30;
}

/**
 * The order inside the plan: Really want first, then the ones added more
 * than once, then the ones past you didn't regret, then the longest wanted,
 * then the cheapest.
 */
function priority(
  wants: MindItem[],
  items: MindItem[],
  personal: number,
  today: string,
) {
  const skip = new Map(
    wants.map((w) => [
      w.id,
      wantAdvice(
        { category: w.category, price: w.price, days: daysWaited(w, today) },
        items,
        personal,
      ),
    ]),
  );
  const rank = (w: MindItem) => (skip.get(w.id)?.verdict === "no" ? 1 : 0);
  return {
    advice: skip,
    sorted: wants.toSorted((a, b) => {
      if (a.really !== b.really) return a.really ? -1 : 1;
      // Wanted again after letting it go: it matters.
      if (a.timesAdded !== b.timesAdded) return b.timesAdded - a.timesAdded;
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (a.addedOn !== b.addedOn) return a.addedOn.localeCompare(b.addedOn);
      return (a.price ?? 0) - (b.price ?? 0);
    }),
  };
}

/**
 * The month index (1 = the next salary) when the pot holds `need`, given
 * what's in it now and what goes in each month, not before `from`. Null
 * with no pot or past the horizon.
 */
function potMonth(
  need: number,
  balance: number,
  amount: number,
  from = 1,
): number | null {
  if (need <= balance) return Math.max(from, 1);
  if (amount <= 0) return null;
  const m = Math.max(from, Math.ceil((need - balance) / amount));
  return m > HORIZON ? null : m;
}

/**
 * The plan in three sections (owner, 26 Dec 2026):
 * - Small wants (up to SMALL_MAX): one of them can be bought each salary
 *   month, from Personal. Once one is bought this month, the rest wait for
 *   next month.
 * - Save for it (up to SAVE_MAX): from the pot, one at a time in order, so
 *   each gets a month.
 * - Big buys (above SAVE_MAX): wait for the emergency fund, then the pot,
 *   with the ways to get there and what each costs.
 */
export function planWishlist(input: WishPlanInput): WishPlan {
  const { items, personal, salary, today, pot, emergency } = input;
  const { from, next } = salaryWindow(input.lastSalary, today);
  const daysToSalary = Math.max(1, daysBetween(today, next));
  const left = personal - input.spentSinceSalary;
  const monthAt = (m: number) => paydayAfter(next, m - 1);
  const sizeOf = (price: number): BucketKey =>
    price <= SMALL_MAX ? "small" : price <= SAVE_MAX ? "save" : "big";

  // The emergency fund holds big buys until it's full.
  const efWaiting = !!emergency && !emergency.reached;
  const efMonth =
    efWaiting && emergency.fullBy
      ? monthsBetween(next, emergency.fullBy) + 1
      : efWaiting
        ? null
        : 0;
  const efFullText =
    efWaiting && emergency.fullBy ? monthLabel(emergency.fullBy) : null;

  const open = items.filter((i) => i.kind === "want" && i.status === "open");
  const { advice, sorted } = priority(open, items, personal, today);
  const priced = sorted.filter((w) => (w.price ?? 0) > 0);

  // A small want already bought this salary month uses this month's one.
  const boughtSmall = items.find(
    (i) =>
      i.kind === "want" &&
      i.status === "handled" &&
      !!i.doneOn &&
      i.doneOn >= from &&
      (i.price ?? 0) > 0 &&
      i.price! <= SMALL_MAX,
  );

  // Save for it, then big buys, queue for the pot in priority order.
  const month = new Map<string, number | null>();
  let queued = 0;
  for (const w of priced) {
    if (sizeOf(w.price!) !== "save") continue;
    queued += w.price!;
    month.set(w.id, potMonth(queued, pot.balance, pot.amount));
  }
  const saveMonths = [...month.values()];
  const queueBig = (amount: number) => {
    let sum = queued;
    const out = new Map<string, number | null>();
    for (const w of priced) {
      if (sizeOf(w.price!) !== "big") continue;
      sum += w.price!;
      out.set(
        w.id,
        efMonth === null
          ? null
          : potMonth(sum, pot.balance, amount, Math.max(1, efMonth)),
      );
    }
    return out;
  };
  const bigMonths = queueBig(pot.amount);
  for (const [id, m] of bigMonths) month.set(id, m);
  const raised = Math.max(pot.amount * 2, 1000);
  const raisedMonths = queueBig(raised);

  const row = (w: MindItem): WishRow => {
    const days = daysWaited(w, today);
    const a = advice.get(w.id) ?? null;
    const price = w.price ?? 0;
    const facts: string[] = [];
    if (!price) {
      return {
        item: w,
        bucket: "noprice",
        source: "month",
        verdict: "Add a rough price to plan it",
        tone: "info",
        facts: ["With a price, the plan can say where it fits."],
        figures: null,
        ways: null,
      };
    }
    const figures = {
      personal:
        personal > 0
          ? plural(Math.max(1, Math.round(price / (personal / 30))), "day")
          : "No budget",
      work:
        salary > 0
          ? plural(Math.max(1, Math.round(price / (salary / WORK_DAYS))), "day")
          : "No salary",
      waited: days === 0 ? "Today" : howLong(days),
    };
    const bucket = sizeOf(price);
    const cool = coolingDays(price, personal);
    const coolUntil = days < cool ? addDays(w.addedOn, cool) : null;
    const m = month.get(w.id) ?? null;
    const when = m === null ? null : monthLabel(monthAt(m));
    const rethink = a?.verdict === "no" && !w.really;
    const fitsLeft = price <= left;

    let verdict: string;
    let tone: WishTone;
    if (rethink) {
      verdict = "Rethink: past you rarely loved these";
      tone = "danger";
    } else if (bucket === "small") {
      if (boughtSmall) {
        verdict = `Next month's pick, from ${dayLabel(next)}`;
        tone = "info";
      } else if (coolUntil) {
        verdict = `Wait till ${dayLabel(coolUntil)}, then it can be this month's`;
        tone = "warning";
      } else if (!fitsLeft) {
        verdict = `Personal left is ${formatINR(Math.max(0, left))}: next month`;
        tone = "warning";
      } else {
        verdict = "Can be this month's buy";
        tone = "success";
      }
    } else if (bucket === "big" && efWaiting) {
      verdict = "Save for it, after your emergency fund";
      tone = "plan";
    } else if (m === null) {
      verdict = "Start a Wishlist pot to save for it";
      tone = "info";
    } else if (price <= pot.balance) {
      verdict = "Buy now from the pot";
      tone = "success";
    } else if (coolUntil) {
      verdict = `Wait till ${dayLabel(coolUntil)}, set for ${when}`;
      tone = "warning";
    } else {
      verdict = `Ready in ${when} from the pot`;
      tone = "info";
    }

    if (bucket === "small")
      facts.push(
        boughtSmall
          ? `You bought ${boughtSmall.text} this month, so this waits for the next salary.`
          : `One small want a month, from Personal. Leaves ${formatINR(left - price)} of Personal till salary.`,
      );
    else if (bucket === "big" && efWaiting)
      facts.push(
        `Over ${formatINR(SAVE_MAX)}, so it waits for your emergency fund${efFullText ? ` (full ${efFullText})` : ""}.`,
      );
    else if (when)
      facts.push(`Paid from the pot in ${when}, after the wants above it.`);
    else facts.push("A Wishlist pot gives it a month.");
    if (w.timesAdded > 1)
      facts.push(
        `You've added this ${w.timesAdded} times, so it's higher in the order.`,
      );
    if (coolUntil)
      facts.push(
        `Cooling off: added ${days === 0 ? "today" : `${plural(days, "day")} ago`}. Still want it on ${dayLabel(coolUntil)}? Then it's a yes.`,
      );
    if (a) facts.push(...a.lines);

    let ways: WishWay[] | null = null;
    if (bucket === "big") {
      const wait = bigMonths.get(w.id) ?? null;
      const fast = raisedMonths.get(w.id) ?? null;
      const late =
        efWaiting && emergency.monthly > 0
          ? Math.ceil(price / emergency.monthly)
          : null;
      const emi = Math.ceil(price / 12);
      ways = [
        {
          title: "Wait",
          when: wait ? monthLabel(monthAt(wait)) : "No date yet",
          cost: efWaiting
            ? `After your emergency fund${efFullText ? ` is full in ${efFullText}` : " has a date"}, from the pot. Goals stay on track.`
            : "From the pot, after the wants above it. Goals stay on track.",
          tone: "success",
        },
        {
          title: `Raise the pot to ${formatINR(raised)}`,
          when: fast ? monthLabel(monthAt(fast)) : "No date yet",
          cost: `Personal drops to ${formatINR(personal - (raised - pot.amount))} a month until then.`,
          tone: "warning",
        },
        {
          title: "Use savings now",
          when: "Now",
          cost:
            late !== null
              ? `Your emergency fund ends up ${plural(late, "month")} late.`
              : `${formatINR(price)} comes out of your savings.`,
          tone: "danger",
        },
        {
          title: "Card EMI, 12 months",
          when: "Now",
          cost: `${formatINR(emi)} a month off Personal for a year${personal > 0 ? `, ${Math.round((emi / personal) * 100)}% of it` : ""}.`,
          tone: "danger",
        },
      ];
    }
    return {
      item: w,
      bucket,
      // Small wants come out of Personal; the rest out of the pot once
      // there is one.
      source: bucket === "small" || pot.amount <= 0 ? "month" : "pot",
      verdict,
      tone,
      facts,
      figures,
      ways,
    };
  };

  const rows = sorted.map(row);
  const pick = (key: BucketKey) => rows.filter((r) => r.bucket === key);
  const nextMonth = monthLabel(next).split(" ")[0];
  const buckets: WishBucket[] = [
    {
      key: "small" as const,
      title: boughtSmall ? "Next month" : "This month",
      note: `Under ${formatINR(SMALL_MAX)}`,
      hint: boughtSmall
        ? `You've had this month's one. One of these can be bought from ${dayLabel(next)}.`
        : "One of these can be bought this month.",
      hintTone: boughtSmall ? ("note" as const) : ("good" as const),
      rows: pick("small"),
    },
    {
      key: "save" as const,
      title: "Save for it",
      note: `${formatINR(SMALL_MAX + 1)} to ${formatINR(SAVE_MAX)}, from the pot`,
      hint:
        pot.amount <= 0
          ? "Start a Wishlist pot and each of these gets a month."
          : null,
      hintTone: "note" as const,
      rows: pick("save"),
    },
    {
      key: "big" as const,
      title: "Big buys",
      note: `Over ${formatINR(SAVE_MAX)}`,
      hint:
        efWaiting && !emergency.fullBy
          ? "Add a date to your emergency fund to plan these."
          : efWaiting
            ? `These wait for your emergency fund, full ${efFullText}.`
            : null,
      hintTone: "note" as const,
      rows: pick("big"),
    },
    {
      key: "noprice" as const,
      title: "No price yet",
      note: "",
      hint: null,
      hintTone: "note" as const,
      rows: pick("noprice"),
    },
  ].filter((b) => b.rows.length > 0);

  // Your order of things: goals first, then wants.
  const ladder: { title: string; sub: string }[] = [];
  if (emergency) {
    ladder.push({
      title: emergency.name,
      sub: emergency.reached
        ? "Full. Big buys don't wait for it."
        : `${formatINRCompact(emergency.current)} of ${formatINRCompact(emergency.aim)} · ${
            emergency.fullBy
              ? `full ${monthLabel(emergency.fullBy)} at ${formatINR(emergency.monthly)} a month`
              : "add a date to see when it's full"
          }`,
    });
  }
  if (input.nextGoals.length > 0)
    ladder.push({
      title: input.nextGoals.slice(0, 2).join(", then "),
      sub:
        efWaiting && emergency.fullBy && emergency.monthly > 0
          ? `The ${formatINR(emergency.monthly)} frees up in ${monthLabel(addMonths(emergency.fullBy, 1))} and goes here first`
          : "Their monthly amounts come before any want",
    });
  if (pick("small").length > 0)
    ladder.push({
      title: "Small wants, one a month",
      sub: boughtSmall
        ? `Next one from ${dayLabel(next)}`
        : `One this month, from Personal; then one each month from ${nextMonth}`,
    });
  if (saveMonths.length > 0) {
    const dated = saveMonths.filter((m): m is number => m !== null);
    ladder.push({
      title: "Save for it, from the pot",
      sub:
        pot.amount <= 0
          ? "Start a pot to give each one a month"
          : dated.length < saveMonths.length
            ? "Some are more than 10 years away at this pot"
            : `All planned by ${monthLabel(monthAt(Math.max(...dated)))}`,
    });
  }
  const bigs = pick("big");
  if (bigs.length > 0) {
    const first = bigs[0];
    const wait = bigMonths.get(first.item.id) ?? null;
    ladder.push({
      title:
        bigs.length === 1
          ? first.item.text
          : `${first.item.text} and ${plural(bigs.length - 1, "more", "more")}`,
      sub: wait
        ? `Ready ${monthLabel(monthAt(wait))} if you wait`
        : "No date yet: see its ways to get there",
    });
  }

  return {
    left,
    spent: input.spentSinceSalary,
    nextSalary: next,
    daysToSalary,
    perDay: left > 0 ? Math.floor(left / daysToSalary) : null,
    suggestion: potSuggestion(personal + pot.amount, input.avgSpend),
    ladder,
    buckets,
    total: open.reduce((s, w) => s + (w.price ?? 0), 0),
    count: open.length,
    unpriced: open.filter((w) => !w.price).length,
  };
}

/** Bought it from the plan: from this month's Personal if it fits, else the pot. */
export function paidFromFor(price: number | null, left: number) {
  return (price ?? 0) <= left ? ("month" as const) : ("pot" as const);
}

/** Money into savings or investments, by fixed words: not spending. */
const SAVING =
  /mutual ?fund|\bmf\b|\bsip\b|stocks|money|securities|broking|invest|demat|\bnps\b|\bppf\b|\brd\b|\bfd\b|deposit/i;
const name = (p: string | null) => (p ?? "").trim().toLowerCase();

/**
 * Spending that counts against Personal (owner, 26 Dec 2026): card spends
 * and UPI money out, less money that isn't spending, by fixed rules:
 * card bill payments (as on Spending), UPI payments of exactly a Budget
 * line's amount (that bill: rent, say), money into savings or investments,
 * money to someone who has also paid you (settling up, and your own other
 * accounts), and a payment the same amount came back for within 3 days
 * (money passed on for someone else).
 */
export function personalSpend(
  cardSpends: { amount: number; date: string }[],
  bankSpends: { amount: number; date: string; party: string | null }[],
  billAmounts: number[],
  from: string,
  to: string,
  paysACard: (party: string | null) => boolean,
  credits: { amount: number; date: string; party: string | null }[] = [],
): number {
  const bills = new Set(billAmounts.filter((a) => a > 0));
  const payers = new Set(credits.map((c) => name(c.party)).filter(Boolean));
  const inRange = (d: string) => d >= from && d <= to;
  const cameBack = (s: { amount: number; date: string }) =>
    credits.some(
      (c) =>
        c.amount === s.amount &&
        Math.abs(Date.parse(c.date) - Date.parse(s.date)) <= 3 * 86_400_000,
    );
  return (
    cardSpends
      .filter((s) => inRange(s.date))
      .reduce((t, s) => t + s.amount, 0) +
    bankSpends
      .filter(
        (s) =>
          inRange(s.date) &&
          !paysACard(s.party) &&
          !bills.has(s.amount) &&
          !SAVING.test(s.party ?? "") &&
          !payers.has(name(s.party)) &&
          !cameBack(s),
      )
      .reduce((t, s) => t + s.amount, 0)
  );
}
