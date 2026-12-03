// The Cards page status, like the owner's sheet: what has to be paid (card
// bills and this month's EMIs) against what's in the bank. Card bills aren't
// debt and the bank balance isn't an asset: both revolve every month, so
// neither touches net worth. Pure: callers pass today.

import type { Card } from "./cards";
import { loanView, type Loan } from "./loans";

export interface Payable {
  key: string;
  kind: "bill" | "emi";
  /** Bill or loan id, for marking it paid. */
  id: string;
  name: string;
  /** "Nov 2026 bill" or "EMI". */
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
  /** Bank minus what's to pay: negative means short. */
  status: number;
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

export function moneyStatus({
  cards,
  loans,
  bank,
  today,
}: {
  cards: Card[];
  loans: Loan[];
  bank: number | null;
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
  for (const l of loans) {
    // A loan on a card is paid with that card's bill.
    if (l.cardId) continue;
    const next = loanView(l, today).next;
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
  payables.sort(
    (a, b) =>
      (a.due ?? "9999").localeCompare(b.due ?? "9999") || b.amount - a.amount,
  );
  const toPay = payables.reduce((s, p) => s + p.amount, 0);
  const inBank = bank ?? 0;
  return { payables, toPay, bank: inBank, status: inBank - toPay };
}
