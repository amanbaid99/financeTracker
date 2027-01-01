// The Cards page status, like the owner's sheet: what has to be paid (card
// bills and this month's EMIs) against what's in the bank. Card bills aren't
// debt and the bank balance isn't an asset: both revolve every month, so
// neither touches net worth. Pure: callers pass today.

import type { Card } from "./cards";
import { loanView, type Loan } from "./loans";

/** Something you typed in: money owed to you, or something else to pay. */
export interface MoneyItem {
  id: string;
  kind: "owed_to_me" | "to_pay";
  label: string;
  amount: number;
  due: string | null;
  /** The self loan: money the Budget owes you. Counted in Overall, not in
   * what's free a day. Its row opens the self loan's log. */
  self?: boolean;
  /** A Splitter balance (owner, 1 Jan 2027): its row opens the Splitter. */
  split?: boolean;
}

export interface Payable {
  key: string;
  kind: "bill" | "emi" | "item" | "split";
  /** Bill or loan id, for marking it paid. */
  id: string;
  name: string;
  /** "Nov 2026 bill", "EMI" or "To pay". */
  detail: string;
  amount: number;
  /** Due date, when known. */
  due: string | null;
  cardId?: string;
}

export interface MoneyStatus {
  payables: Payable[];
  toPay: number;
  bank: number;
  /** Money owed to you, soonest first. */
  owed: MoneyItem[];
  /** Bank plus what you're owed. */
  credit: number;
  /** In the bank minus what's due now: negative means short. Money owed
   * to you isn't counted here; it is in Overall. */
  status: number;
  /**
   * Billed and not paid yet (owner, 1 Jan 2027): unpaid card bills, plus
   * loan EMIs billed on a card statement (a loan with a bill day, such as a
   * card's jumbo loan) once that statement is out.
   */
  billed: number;
  /** Unpaid card bills: the big number on Status. */
  bills: {
    total: number;
    count: number;
    nextDue: string | null;
    late: boolean;
  };
  /** Unpaid bills by card id, for the card faces. */
  byCard: Record<string, { unpaid: number; nextDue: string | null }>;
  /**
   * Credit minus everything owed on cards (the outstanding you typed, else
   * unpaid bills), EMIs, other things to pay and what's left to pay back
   * (`payingBack`). Card EMIs not billed yet are
   * left out (see `emisAhead`). Null until any card has an outstanding amount.
   */
  afterAll: number | null;
  /**
   * Principal of card EMIs inside a typed outstanding but not billed yet:
   * `afterAll - emisAhead` is the overall with them. 0 without any.
   */
  emisAhead: number;
  /**
   * Was the big number on Status for a day (20 Dec 2026), now Overall
   * (`afterAll`) is back. Could you clear every
   * card today? The bank, minus everything on your cards (card EMIs not
   * billed yet left out), minus other bills still due this month. Money
   * owed to you isn't counted until it lands.
   */
  clear: number;
  /** Everything on your cards, as counted in `clear`. */
  cardsOwed: number;
  /** EMIs and other things to pay this month (not card bills). */
  otherBills: number;
  /** Money owed to you, counted in `clear`. */
  comingBack: number;
  /**
   * What's left on loans with no EMI (money owed to family, paid back bit by
   * bit). Counted in Overall (owner, 21 Dec 2026), so it shrinks as payments
   * are logged. Not in This month: none of it is due now.
   */
  payingBack: number;
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 0)).getUTCDate();
const onDay = (y: number, m: number, d: number) =>
  `${y}-${pad(m)}-${pad(Math.min(d, lastDay(y, m)))}`;

/** Last day of the month `today` is in. */
export function monthEnd(today: string): string {
  const [y, m] = today.split("-").map(Number);
  return onDay(y, m, 31);
}

/**
 * When a statement is due: the first `dueDay` after the statement date.
 * `month` is "yyyy-mm"; the statement date is its `statementDay` (1st when
 * unknown). Null without a due day.
 */
export function billDueDate(
  month: string,
  statementDay: number | null | undefined,
  dueDay: number | null | undefined,
): string | null {
  if (!dueDay) return null;
  const [y, m] = month.split("-").map(Number);
  const statement = onDay(y, m, statementDay ?? 1);
  const same = onDay(y, m, dueDay);
  if (same > statement) return same;
  return m === 12 ? onDay(y + 1, 1, dueDay) : onDay(y, m + 1, dueDay);
}

const byDue = (a: { due: string | null }, b: { due: string | null }) =>
  (a.due ?? "9999").localeCompare(b.due ?? "9999");

export function moneyStatus({
  cards,
  loans,
  bank,
  items = [],
  today,
}: {
  cards: Card[];
  loans: Loan[];
  bank: number | null;
  /** Open items you typed in (not yet paid or received). */
  items?: MoneyItem[];
  today: string;
}): MoneyStatus {
  const payables: Payable[] = [];
  for (const c of cards)
    for (const b of c.bills)
      if (!b.paid && b.amount > 0)
        payables.push({
          key: `bill-${b.id}`,
          kind: "bill",
          id: b.id,
          name: c.label,
          detail: `${MONTHS[Number(b.month.slice(5, 7)) - 1]} ${b.month.slice(0, 4)} bill`,
          amount: b.amount,
          due:
            b.dueDate ??
            billDueDate(b.month.slice(0, 7), c.statementDay, c.dueDay),
          cardId: c.id,
        });
  const end = monthEnd(today);
  let billedEmis = 0;
  for (const l of loans) {
    // A loan on a card is paid with that card's bill.
    if (l.cardId) continue;
    const next = loanView(l, today).next;
    // Billed on a statement: the statement before the EMI is out.
    if (next && l.billDay && statementBefore(next.date, l.billDay) <= today)
      billedEmis += next.amount;
    if (next && next.date <= end)
      payables.push({
        key: `emi-${l.id}-${next.date}`,
        kind: "emi",
        id: l.id,
        name: l.name,
        detail: "EMI",
        amount: next.amount,
        due: next.date,
      });
  }
  for (const i of items)
    if (i.kind === "to_pay")
      payables.push({
        key: `item-${i.id}`,
        kind: i.split ? "split" : "item",
        id: i.id,
        name: i.label,
        detail: i.split ? "Splitter" : "To pay",
        amount: i.amount,
        due: i.due,
      });
  payables.sort((a, b) => byDue(a, b) || b.amount - a.amount);
  const toPay = payables.reduce((s, p) => s + p.amount, 0);
  const inBank = bank ?? 0;
  const owed = items.filter((i) => i.kind === "owed_to_me").sort(byDue);
  const comingBack = owed.reduce((s, i) => s + i.amount, 0);
  const credit = inBank + comingBack;
  const billRows = payables.filter((p) => p.kind === "bill");
  const byCard: MoneyStatus["byCard"] = {};
  for (const c of cards) {
    const mine = billRows.filter((p) => p.cardId === c.id);
    byCard[c.id] = {
      unpaid: mine.reduce((s, p) => s + p.amount, 0),
      nextDue:
        mine
          .map((p) => p.due)
          .filter((d): d is string => !!d)
          .sort()[0] ?? null,
    };
  }
  const nextDue =
    billRows
      .map((p) => p.due)
      .filter((d): d is string => !!d)
      .sort()[0] ?? null;
  const typed = cards.some((c) => c.outstanding != null);
  // A card owes its outstanding (less `less`), never below its unpaid bills.
  const owedOn = (c: Card, less: number) =>
    Math.max(
      c.outstanding == null ? 0 : c.outstanding - less,
      byCard[c.id].unpaid,
    );
  // Only a typed outstanding holds EMIs not billed yet; bills alone don't.
  const cardOwed = cards.reduce(
    (s, c) => s + owedOn(c, c.outstanding == null ? 0 : (c.emisAhead ?? 0)),
    0,
  );
  const withEmis = cards.reduce((s, c) => s + owedOn(c, 0), 0);
  const otherToPay = toPay - billRows.reduce((s, p) => s + p.amount, 0);
  const payingBack = loans.reduce((s, l) => {
    if (l.cardId || (l.emi ?? 0) > 0 || l.inOverall === false) return s;
    const v = loanView(l, today);
    return v.closed ? s : s + Math.max(0, v.state.balance);
  }, 0);
  return {
    payables,
    toPay,
    bank: inBank,
    owed,
    credit,
    status: inBank - toPay,
    billed: billRows.reduce((s, p) => s + p.amount, 0) + billedEmis,
    bills: {
      total: billRows.reduce((s, p) => s + p.amount, 0),
      count: billRows.length,
      nextDue,
      late: !!nextDue && nextDue <= today,
    },
    byCard,
    afterAll: typed ? credit - cardOwed - otherToPay - payingBack : null,
    emisAhead: typed ? withEmis - cardOwed : 0,
    clear: inBank + comingBack - cardOwed - otherToPay,
    cardsOwed: cardOwed,
    otherBills: otherToPay,
    comingBack,
    payingBack,
  };
}

/** The statement day on or before `date` (yyyy-mm-dd), as yyyy-mm-dd. */
export function statementBefore(date: string, day: number): string {
  let y = Number(date.slice(0, 4));
  let m = Number(date.slice(5, 7));
  const last = (yy: number, mm: number) =>
    new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  if (Number(date.slice(8, 10)) < Math.min(day, last(y, m))) {
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  const d = Math.min(day, last(y, m));
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
