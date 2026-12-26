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
import { formatINR, formatINRCompact } from "./format";
import { daysWaited, howLong, wantAdvice, type MindItem } from "./mind";

export const POT_LINE_ID = "wishlist-pot";
export const POT_LINE_NAME = "Wishlist pot";
/** The usual salary day when no salary is found in the bank emails. */
export const SALARY_DAY = 25;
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

export type BucketKey =
  "now" | "next" | "soon" | "later" | "after" | "nopot" | "noprice";

export interface WishBucket {
  key: BucketKey;
  title: string;
  note: string;
  hint: string | null;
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

/**
 * The next salary: a month after the last one found in the bank emails
 * (salary lands in the last week of the month, sometimes early). With none
 * found, or once that day has passed without one, the 25th.
 */
export function nextSalaryDate(lastSalary: string | null, today: string) {
  if (lastSalary) {
    const next = addMonths(lastSalary, 1);
    if (next > today) return next;
  }
  const thisMonth = `${today.slice(0, 8)}${SALARY_DAY}`;
  return thisMonth > today ? thisMonth : addMonths(thisMonth, 1);
}

/** The window the Personal left is counted in: last salary to the next. */
export function salaryWindow(lastSalary: string | null, today: string) {
  const next = nextSalaryDate(lastSalary, today);
  const from =
    lastSalary && lastSalary <= today && addMonths(lastSalary, 1) > today
      ? lastSalary
      : addMonths(next, -1);
  return { from, next };
}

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
 * The order inside the plan: Really want first, then the ones past you
 * didn't regret, then the longest wanted, then the cheapest.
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

export function planWishlist(input: WishPlanInput): WishPlan {
  const { items, personal, salary, today, pot, emergency } = input;
  const { next } = salaryWindow(input.lastSalary, today);
  const daysToSalary = Math.max(1, daysBetween(today, next));
  const left = personal - input.spentSinceSalary;
  const big = Math.max(1, personal / 2);
  const monthAt = (m: number) => addMonths(next, m - 1);

  // The emergency fund holds big wants until it's full.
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

  // Small wants that fit this month, each on its own: from Personal left,
  // else from what's in the pot.
  const nowIds = new Map<string, "month" | "pot">();
  for (const w of priced) {
    if (w.price! > big) continue;
    if (w.price! <= left) nowIds.set(w.id, "month");
    else if (w.price! <= pot.balance) nowIds.set(w.id, "pot");
  }

  // The rest of the small wants queue for the pot in priority order; big
  // ones after them, not before the emergency fund is full.
  const month = new Map<string, number | null>();
  let queued = 0;
  for (const w of priced) {
    if (nowIds.has(w.id) || w.price! > big) continue;
    queued += w.price!;
    month.set(w.id, potMonth(queued, pot.balance, pot.amount));
  }
  const queueBig = (amount: number) => {
    let sum = queued;
    const out = new Map<string, number | null>();
    for (const w of priced) {
      if (w.price! <= big) continue;
      sum += w.price!;
      out.set(
        w.id,
        efMonth === null && efWaiting
          ? null
          : potMonth(sum, pot.balance, amount, efMonth ?? 1),
      );
    }
    return out;
  };
  const bigMonths = queueBig(pot.amount);
  for (const [id, m] of bigMonths) month.set(id, m);
  const lastSmall = [...month]
    .filter(([id]) => priced.find((w) => w.id === id)!.price! <= big)
    .map(([, m]) => m);

  const raised = Math.max(pot.amount * 2, 1000);
  const raisedMonths = queueBig(raised);

  const row = (w: MindItem): WishRow => {
    const days = daysWaited(w, today);
    const a = advice.get(w.id) ?? null;
    const price = w.price ?? 0;
    const facts: string[] = [];
    const figures =
      price > 0
        ? {
            personal:
              personal > 0
                ? plural(
                    Math.max(1, Math.round(price / (personal / 30))),
                    "day",
                  )
                : "No budget",
            work:
              salary > 0
                ? plural(
                    Math.max(1, Math.round(price / (salary / WORK_DAYS))),
                    "day",
                  )
                : "No salary",
            waited: days === 0 ? "Today" : howLong(days),
          }
        : null;
    if (!price) {
      return {
        item: w,
        bucket: "noprice",
        source: "month",
        verdict: "Add a rough price to plan it",
        tone: "info",
        facts: ["With a price, the plan can say when it fits."],
        figures: null,
        ways: null,
      };
    }
    const cool = coolingDays(price, personal);
    const coolUntil = days < cool ? addDays(w.addedOn, cool) : null;
    const isBig = price > big;
    const now = nowIds.get(w.id);
    const m = month.get(w.id) ?? null;
    const rethink = a?.verdict === "no" && !w.really;

    let bucket: BucketKey;
    if (now) bucket = "now";
    else if (isBig && efWaiting) bucket = "after";
    else if (m === null) bucket = "nopot";
    else if (m === 1) bucket = "next";
    else if (m <= 3) bucket = "soon";
    else bucket = "later";

    let verdict: string;
    let tone: WishTone;
    const when = m === null ? null : monthLabel(monthAt(m));
    if (rethink) {
      verdict = "Rethink: past you rarely loved these";
      tone = "danger";
    } else if (bucket === "after") {
      verdict = "Save for it, after your emergency fund";
      tone = "plan";
    } else if (coolUntil) {
      verdict = `Wait till ${dayLabel(coolUntil)}, then ${
        now ? "buy" : when ? `it's set for ${when.slice(0, 3)}` : "plan it"
      }`;
      tone = "warning";
    } else if (now) {
      verdict =
        now === "month" ? "Buy now: fits this month" : "Buy now from the pot";
      tone = "success";
    } else if (when) {
      verdict = `Ready in ${when} from the pot`;
      tone = "info";
    } else {
      verdict = "Start a Wishlist pot to plan this";
      tone = "info";
    }

    if (now === "month")
      facts.push(
        `Comes from this month's Personal. Leaves ${formatINR(left - price)} till salary.`,
      );
    else if (now === "pot")
      facts.push(
        `Comes from the pot. Leaves ${formatINR(pot.balance - price)} in it.`,
      );
    else if (bucket === "after")
      facts.push(
        `More than half a month of Personal, so it waits for your emergency fund${efFullText ? ` (full ${efFullText})` : ""}.`,
      );
    else if (when)
      facts.push(`Paid from the pot in ${when}, after the wants above it.`);
    else
      facts.push(
        "It doesn't fit what's left this month. A pot gives it a month.",
      );
    if (coolUntil)
      facts.push(
        `Cooling off: added ${days === 0 ? "today" : `${plural(days, "day")} ago`}. Still want it on ${dayLabel(coolUntil)}? Then it's a yes.`,
      );
    if (a) facts.push(...a.lines);

    let ways: WishWay[] | null = null;
    if (isBig) {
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
      source: now ?? (price <= left ? "month" : "pot"),
      verdict,
      tone,
      facts,
      figures,
      ways,
    };
  };

  const rows = sorted.map(row);
  const pick = (key: BucketKey) => rows.filter((r) => r.bucket === key);
  const nowRows = pick("now");
  const nowMonth = nowRows.filter((r) => r.source === "month");
  const allFit = nowMonth.reduce((s, r) => s + (r.item.price ?? 0), 0) <= left;
  const fitCount = (() => {
    let sum = 0;
    let n = 0;
    for (const r of nowMonth.toSorted(
      (a, b) => (a.item.price ?? 0) - (b.item.price ?? 0),
    )) {
      sum += r.item.price ?? 0;
      if (sum <= left) n++;
    }
    return n;
  })();
  const buckets: WishBucket[] = [
    {
      key: "now" as const,
      title: "This month",
      note: `${formatINR(Math.max(0, left))} left`,
      hint:
        nowMonth.length > 1 && !allFit
          ? fitCount <= 1
            ? "Enough for one of these. Buy one and the rest move to the pot."
            : `Enough for ${fitCount} of these together. The rest move to the pot.`
          : null,
      rows: nowRows,
    },
    {
      key: "next" as const,
      title: "Next month",
      note: `${monthLabel(monthAt(1))}, from the pot`,
      hint: null,
      rows: pick("next"),
    },
    {
      key: "soon" as const,
      title: "In 3 months",
      note: `${monthLabel(monthAt(2)).slice(0, 3)} to ${monthLabel(monthAt(3)).slice(0, 3)}`,
      hint: null,
      rows: pick("soon"),
    },
    {
      key: "later" as const,
      title: "Later",
      note: `${monthLabel(monthAt(4)).slice(0, 3)} onwards`,
      hint: null,
      rows: pick("later"),
    },
    {
      key: "after" as const,
      title: "After your emergency fund",
      note: efFullText ? `full ${efFullText}` : "no date yet",
      hint:
        efWaiting && !emergency.fullBy
          ? "Add a date to your emergency fund to plan these."
          : null,
      rows: pick("after"),
    },
    {
      key: "nopot" as const,
      title: "Needs a pot",
      note: "no month yet",
      hint: "These don't fit this month. Start a Wishlist pot and each one gets a month.",
      rows: pick("nopot"),
    },
    {
      key: "noprice" as const,
      title: "No price yet",
      note: "",
      hint: null,
      rows: pick("noprice"),
    },
  ].filter((b) => b.rows.length > 0);

  // Your order of things: goals first, then wants.
  const ladder: { title: string; sub: string }[] = [];
  if (emergency) {
    ladder.push({
      title: emergency.name,
      sub: emergency.reached
        ? "Full. Big wants don't wait for it."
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
  const smallLeft = lastSmall.filter((m): m is number => m !== null);
  ladder.push({
    title: "Small wants, from the pot",
    sub:
      pot.amount <= 0
        ? "Start a pot to give each one a month"
        : lastSmall.length === 0
          ? nowRows.length > 0
            ? "The rest fit this month"
            : "Nothing waiting"
          : smallLeft.length < lastSmall.length
            ? "Some are more than 10 years away at this pot"
            : `All planned by ${monthLabel(monthAt(Math.max(...smallLeft)))}`,
  });
  const bigs = rows.filter((r) => r.ways);
  if (bigs.length > 0) {
    const first = bigs[0];
    const wait = bigMonths.get(first.item.id) ?? null;
    ladder.push({
      title:
        bigs.length === 1
          ? first.item.text
          : `${first.item.text} and ${plural(bigs.length - 1, "more")}`,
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
