// What's due between today and the end of this month: loan EMIs, card
// bills with a due date, and bills fund payments. Pure: callers pass today.

import type { Card } from "./cards";
import { loanView, type Loan } from "./loans";
import type { TrackedGoal } from "./tracker";

export interface DueItem {
  key: string;
  name: string;
  kind: "EMI" | "Card bill" | "Bills fund";
  amount: number;
  date: string;
}

/** Last day of the month `today` is in. */
function monthEnd(today: string): string {
  const [y, m] = today.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${today.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}

export function dueThisMonth({
  loans,
  cards,
  goals,
  today,
}: {
  loans: Loan[];
  cards: Card[];
  goals: TrackedGoal[];
  today: string;
}): DueItem[] {
  const end = monthEnd(today);
  const inRange = (date: string | null | undefined): date is string =>
    !!date && date >= today && date <= end;
  const items: DueItem[] = [];
  for (const l of loans) {
    // EMIs of a loan on a card are part of that card's bill.
    if (l.cardId) continue;
    const next = loanView(l, today).next;
    if (next && inRange(next.date))
      items.push({
        key: `emi-${l.id}-${next.date}`,
        name: l.name,
        kind: "EMI",
        amount: next.amount,
        date: next.date,
      });
  }
  for (const c of cards)
    for (const b of c.bills)
      if (!b.paid && b.amount > 0 && inRange(b.dueDate))
        items.push({
          key: `card-${b.id}`,
          name: c.label,
          kind: "Card bill",
          amount: b.amount,
          date: b.dueDate,
        });
  for (const g of goals)
    for (const [i, e] of (g.billsFund?.upcoming ?? []).entries())
      if (inRange(e.date))
        items.push({
          key: `bill-${g.id}-${i}`,
          name: e.name,
          kind: "Bills fund",
          amount: e.amount,
          date: e.date,
        });
  return items.sort(
    (a, b) => a.date.localeCompare(b.date) || b.amount - a.amount,
  );
}
