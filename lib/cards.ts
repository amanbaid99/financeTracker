import type { LoungeAllowances } from "./card-lounges";
import type { CardBenefits, LoungeVisit } from "./card-benefits";
import type { EmailSpend } from "./card-alerts";
import { addMonths } from "./dates";
// Credit card milestones: which period counts now, how much is spent in it,
// and the pace needed to hit the target. Pure functions; "today" is passed in.
//
// Spend toward a milestone comes from logged bills in its period (EMIs on
// the card included), plus unbilled spend worked out from the outstanding
// you typed: outstanding minus unpaid bills.

export type Period =
  | "card_year"
  | "calendar_year"
  | "quarter"
  | "month"
  | "once";

export const PERIOD_LABELS: Record<Period, string> = {
  card_year: "Each card year",
  calendar_year: "Each calendar year",
  quarter: "Each quarter",
  month: "Each month",
  once: "Once, by a date",
};

export interface Milestone {
  id: string;
  name: string;
  target: number;
  period: Period;
  deadline: string | null;
  reward: string | null;
  createdAt: string;
}

export interface Bill {
  id: string;
  /** First day of the statement month. */
  month: string;
  amount: number;
  dueDate: string | null;
  paid: boolean;
  note: string | null;
}

export interface Card {
  featureDetails?: CardBenefits | null;
  loungeVisits?: LoungeVisit[];
  /** Face colour you picked (CARD_COLORS key). */
  color?: string | null;
  /**
   * Total outstanding now: what you typed plus spends from alert emails since
   * then. Null when not added. outstandingOn is the day it's current as of.
   */
  outstanding?: number | null;
  outstandingOn?: string | null;
  /** The moment of that last change (newest email spend, or when you typed it). Null if not known. */
  outstandingAt?: string | null;
  /** The amount you typed and when (`at` is null for amounts typed before email spends). */
  typedOutstanding?: { amount: number; on: string; at: string | null } | null;
  /**
   * Principal of EMIs on this card not billed yet (see lib/card-emis.ts). The
   * bank's outstanding includes it, but it isn't due this month or new spend.
   */
  emisAhead?: number;
  /** Purchases on this card turned into EMIs, for milestones. */
  emiPurchases?: EmiPurchase[];
  /** Spends from alert emails added on top of what you typed, newest first. */
  emailSpends?: EmailSpend[];
  /** IST days of every email spend in the last 120 days, to spot quiet alerts. */
  emailSpendDays?: string[];
  /** Last 4 digits, to match alert emails to this card. */
  last4?: string | null;
  /** An add-on card's last 4 digits: its alert spends count on this card. */
  addonLast4?: string | null;
  /** What the bank says you've spent this card year, and the day you read it. */
  bankSpent?: { amount: number; on: string } | null;
  /** Spends from alert emails (last 120 days), by IST day. */
  alertSpends?: { day: string; amount: number }[];
  /** Your order for cards, lowest first; null comes after, busiest first. */
  sortOrder?: number | null;
  /** Free lounge visits by type and period. Null: not added; empty: no access. */
  loungeAllowances?: LoungeAllowances | null;
  id: string;
  label: string;
  annualFee: number | null;
  statementDay?: number | null;
  /** The day of the month bills are due. */
  dueDay?: number | null;
  /** The day the card year starts (any year; only month and day are used). */
  yearStart: string | null;
  rewards: string | null;
  benefits: string[];
  /** Spend categories this card suits (keys of SPEND_CATEGORIES). */
  bestFor: string[];
  milestones: Milestone[];
  /** Newest month first. */
  bills: Bill[];
  /** @deprecated Retained for old records only. Not used in milestone calculations. */
  unbilled?: number;
  unbilledAsOf?: string | null;
}

/** What a milestone needs from its card to count spend. */
export type CardSpend = Pick<
  Card,
  | "yearStart"
  | "bills"
  | "outstanding"
  | "outstandingOn"
  | "statementDay"
  | "emisAhead"
  | "emiPurchases"
  | "bankSpent"
  | "alertSpends"
>;

/** A purchase turned into EMIs: bought a month before the first EMI. */
export interface EmiPurchase {
  principal: number;
  emi: number;
  firstEmi: string;
  totalEmis: number;
}

export type MilestoneStatus =
  | "achieved"
  | "on_pace"
  | "behind"
  | "missed"
  | "no_end";

export interface MilestoneState extends Milestone {
  /** The period counting now; null end means no deadline. */
  start: string | null;
  end: string | null;
  /** Bills in this period plus unbilled spend. */
  spentNow: number;
  /** From logged bills in this period. */
  billed: number;
  /** Unbilled spend counted in this period, 0 when none. */
  unbilled: number;
  /** EMI purchases made in this period, at their full amount. */
  emi: number;
  /** Counted from what the bank said, plus spends after that day. */
  bank: { amount: number; on: string; since: number } | null;
  /** How many bills were counted. */
  billCount: number;
  progress: number;
  remaining: number;
  daysLeft: number | null;
  /** Spend needed a month from now to reach the target in time. */
  neededPerMonth: number | null;
  status: MilestoneStatus;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m - 1, d));
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
};
const days = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const addDays = (s: string, n: number) =>
  iso(new Date(Date.parse(s) + n * 86_400_000));

/** A month/day in a given year, moved to the 28th for 29 Feb in other years. */
function onDay(y: number, m: number, d: number): string {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return iso(utc(y, m, Math.min(d, last)));
}

/** First and last day of the period that contains `today`. */
export function periodBounds(
  period: Period,
  todayISO: string,
  yearStart: string | null,
  deadline: string | null,
): { start: string | null; end: string | null } {
  const t = parse(todayISO);
  switch (period) {
    case "month":
      return { start: onDay(t.y, t.m, 1), end: onDay(t.y, t.m, 31) };
    case "quarter": {
      const q = Math.floor((t.m - 1) / 3) * 3 + 1;
      return { start: onDay(t.y, q, 1), end: onDay(t.y, q + 2, 31) };
    }
    case "calendar_year":
      return { start: onDay(t.y, 1, 1), end: onDay(t.y, 12, 31) };
    case "card_year": {
      if (!yearStart)
        return { start: onDay(t.y, 1, 1), end: onDay(t.y, 12, 31) };
      const a = parse(yearStart);
      let start = onDay(t.y, a.m, a.d);
      if (start > todayISO) start = onDay(t.y - 1, a.m, a.d);
      const s = parse(start);
      return { start, end: addDays(onDay(s.y + 1, a.m, a.d), -1) };
    }
    case "once":
      return { start: null, end: deadline };
  }
}

/** First day of the month an ISO date falls in. */
const monthOf = (isoDate: string) => `${isoDate.slice(0, 7)}-01`;

/**
 * Bills that count toward a period: statement months from the month the
 * period starts in, up to its end.
 */
export function billsInPeriod(
  bills: Bill[],
  start: string,
  end: string | null,
): Bill[] {
  const from = monthOf(start);
  return bills.filter((b) => b.month >= from && (!end || b.month <= end));
}

/** The day a bill was generated: its statement day, else the 1st. */
function billDate(b: Bill, statementDay: number | null | undefined): string {
  const { y, m } = parse(b.month);
  return statementDay ? onDay(y, m, statementDay) : b.month;
}

/**
 * Spend since the last bill: the outstanding you typed minus unpaid bills
 * and EMI principal not billed yet.
 * Null when there's no outstanding, or it's older than the latest bill
 * (it would be out of date). Never below 0.
 */
export function unbilledSpend(
  card: Pick<
    CardSpend,
    "bills" | "outstanding" | "outstandingOn" | "statementDay" | "emisAhead"
  >,
): { amount: number; asOf: string } | null {
  if (card.outstanding == null || !card.outstandingOn) return null;
  const latest = card.bills
    .map((b) => billDate(b, card.statementDay))
    .sort()
    .at(-1);
  if (latest && card.outstandingOn < latest) return null;
  const unpaid = card.bills
    .filter((b) => !b.paid)
    .reduce((a, b) => a + b.amount, 0);
  return {
    amount: Math.max(0, card.outstanding - unpaid - (card.emisAhead ?? 0)),
    asOf: card.outstandingOn,
  };
}

export function milestoneState(
  m: Milestone,
  todayISO: string,
  card: CardSpend = {
    yearStart: null,
    bills: [],
  },
): MilestoneState {
  const { start, end } = periodBounds(
    m.period,
    todayISO,
    card.yearStart,
    m.deadline,
  );
  // A one-off milestone counts from when it was added.
  const from = start ?? m.createdAt.slice(0, 10);
  const counted = billsInPeriod(card.bills, from, end);
  // EMI purchases count in full in the period they were made (your banks
  // count them). Their monthly instalments inside those bills are taken out,
  // so nothing counts twice.
  const months = new Set(counted.map((b) => b.month));
  let instalments = 0;
  let emi = 0;
  for (const p of card.emiPurchases ?? []) {
    const bought = addMonths(p.firstEmi, -1);
    if (bought >= from && (!end || bought <= end) && bought <= todayISO)
      emi += p.principal;
    for (let k = 0; k < p.totalEmis; k++) {
      const on = addMonths(p.firstEmi, k);
      if (on > todayISO) break;
      const sd = card.statementDay;
      const billMonth =
        sd && Number(on.slice(8, 10)) > sd
          ? monthOf(addMonths(on, 1))
          : monthOf(on);
      if (months.has(billMonth)) instalments += p.emi;
    }
  }
  const billed = Math.max(
    0,
    counted.reduce((a, b) => a + Math.max(0, b.amount), 0) - instalments,
  );
  // Unbilled spend counts when the outstanding was typed inside this period.
  const ub = unbilledSpend(card);
  const unbilled =
    ub && ub.asOf >= from && (!end || ub.asOf <= end) ? ub.amount : 0;
  // What the bank says, read inside this period, beats adding up bills: it
  // plus alert-email spends and EMI purchases after that day.
  const bank =
    card.bankSpent &&
    card.bankSpent.on >= from &&
    (!end || card.bankSpent.on <= end)
      ? card.bankSpent
      : null;
  let since = 0;
  if (bank) {
    for (const t of card.alertSpends ?? [])
      if (t.day > bank.on && t.day <= todayISO && (!end || t.day <= end))
        since += t.amount;
    for (const p of card.emiPurchases ?? []) {
      const bought = addMonths(p.firstEmi, -1);
      if (bought > bank.on && bought <= todayISO && (!end || bought <= end))
        since += p.principal;
    }
  }
  const spentNow = bank ? bank.amount + since : billed + unbilled + emi;
  const remaining = Math.max(0, m.target - spentNow);
  const progress = Math.min(1, spentNow / m.target);
  const daysLeft = end ? Math.max(0, days(todayISO, end) + 1) : null;
  const neededPerMonth =
    daysLeft === null || remaining === 0
      ? null
      : Math.ceil(remaining / Math.max(daysLeft / 30.44, 1 / 30.44));

  let status: MilestoneStatus;
  if (remaining === 0) status = "achieved";
  else if (end && todayISO > end) status = "missed";
  else if (!start || !end) status = "no_end";
  else {
    const elapsed = (days(start, todayISO) + 1) / (days(start, end) + 1);
    status = progress >= elapsed - 0.05 ? "on_pace" : "behind";
  }
  return {
    ...m,
    start,
    end,
    spentNow,
    billed,
    unbilled,
    emi,
    bank: bank ? { ...bank, since } : null,
    billCount: counted.length,
    progress,
    remaining,
    daysLeft,
    neededPerMonth,
    status,
  };
}

/** The milestone to show on the card's row: the soonest one not yet hit. */
export function headlineMilestone(
  states: MilestoneState[],
): MilestoneState | null {
  const open = states.filter(
    (s) => s.status !== "achieved" && s.status !== "missed",
  );
  const pool = open.length ? open : states;
  return (
    [...pool].sort(
      (a, b) =>
        (a.end ?? "9999").localeCompare(b.end ?? "9999") ||
        b.progress - a.progress,
    )[0] ?? null
  );
}

/** Average of the most recent `n` bills, or null with none logged. */
export function averageBill(bills: Bill[], n = 6): number | null {
  const recent = bills.slice(0, n);
  if (recent.length === 0) return null;
  return Math.round(recent.reduce((a, b) => a + b.amount, 0) / recent.length);
}

/** The unpaid bill due soonest. */
export function nextUnpaid(bills: Bill[]): Bill | null {
  return (
    bills
      .filter((b) => !b.paid && b.amount > 0)
      .sort((a, b) =>
        (a.dueDate ?? a.month).localeCompare(b.dueDate ?? b.month),
      )[0] ?? null
  );
}

/** Display order only: unknown due dates are unpaid, never assumed overdue. */
function billPriority(bill: Bill, today: string): number {
  if (bill.paid || bill.amount <= 0) return 3;
  if (!bill.dueDate) return 2;
  return bill.dueDate < today ? 0 : 1;
}

/** Unpaid bills stay visible even when newer paid statements have been logged. */
export function billsForReview(bills: Bill[], today: string): Bill[] {
  return [...bills].sort((a, b) => {
    const priority = billPriority(a, today) - billPriority(b, today);
    if (priority) return priority;
    if (billPriority(a, today) === 3) return b.month.localeCompare(a.month);
    return (a.dueDate ?? a.month).localeCompare(b.dueDate ?? b.month);
  });
}

/** Cards with overdue bills first, followed by dated, undated and settled bills. */
export function cardsForReview(cards: Card[], today: string): Card[] {
  const rows = cards.map((card, index) => ({
    card,
    index,
    bill: billsForReview(card.bills, today).find(
      (b) => !b.paid && b.amount > 0,
    ),
  }));
  rows.sort((a, b) => {
    const priority =
      (a.bill ? billPriority(a.bill, today) : 3) -
      (b.bill ? billPriority(b.bill, today) : 3);
    if (priority) return priority;
    if (a.bill && b.bill) {
      const due = (a.bill.dueDate ?? a.bill.month).localeCompare(
        b.bill.dueDate ?? b.bill.month,
      );
      if (due) return due;
    }
    return a.index - b.index;
  });
  return rows.map((row) => row.card);
}

/** Unfinished milestone cards first, reached cards next, no-milestone cards last.
 * States are recomputed for today's period, so reset milestones move back up.
 * Statement payment metadata does not affect this milestone-only view.
 */
export function cardsForMilestones(cards: Card[], today: string): Card[] {
  return cards
    .map((card, index) => ({
      card,
      index,
      reached:
        card.milestones.length > 0 &&
        card.milestones.every(
          (m) => milestoneState(m, today, card).status === "achieved",
        ),
    }))
    .sort((a, b) => {
      const rank = (row: typeof a) =>
        !row.card.milestones.length ? 2 : row.reached ? 1 : 0;
      return rank(a) - rank(b) || a.index - b.index;
    })
    .map((row) => row.card);
}

/** "due in 2 days", "overdue by 3 days"... for an unpaid bill, with how urgent it is. */
export function dueLabel(
  dueDate: string | null,
  today: string,
): { text: string; tone: "danger" | "warning" | "normal" } {
  if (!dueDate) return { text: "unpaid, due date not set", tone: "normal" };
  const days = Math.round(
    (Date.parse(dueDate) - Date.parse(today)) / (24 * 3600 * 1000),
  );
  if (days < 0)
    return {
      text: `overdue by ${-days} day${days === -1 ? "" : "s"}`,
      tone: "danger",
    };
  if (days === 0) return { text: "due today", tone: "danger" };
  if (days === 1) return { text: "due tomorrow", tone: "warning" };
  if (days <= 7)
    return {
      text: `due in ${days} days`,
      tone: days <= 3 ? "warning" : "normal",
    };
  const [, m, d] = dueDate.split("-").map(Number);
  return {
    text: `due ${d} ${"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m - 1]}`,
    tone: "normal",
  };
}

/**
 * How much a card is used lately, to put the busiest card first: bills from
 * the last 3 months, plus spends from alert emails after the latest bill
 * (earlier ones are already inside a bill). `spends` dates are IST days.
 */
export function recentUse(
  card: Pick<CardSpend, "bills" | "statementDay">,
  spends: { amount: number; kind: "spend" | "credit"; day: string }[],
  todayISO: string,
): number {
  // This month and the two before it.
  const from = addMonths(`${todayISO.slice(0, 7)}-01`, -2);
  const billed = card.bills
    .filter((b) => b.month >= from)
    .reduce((s, b) => s + b.amount, 0);
  const latest = card.bills
    .map((b) => billDate(b, card.statementDay))
    .sort()
    .at(-1);
  const since = spends
    .filter((s) => s.kind === "spend" && (!latest || s.day > latest))
    .reduce((s, x) => s + x.amount, 0);
  return billed + since;
}
