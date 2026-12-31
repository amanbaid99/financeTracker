// Self loan (owner, 31 Dec 2026): money the Budget borrowed from you for big
// payments it hadn't planned. A log of what you took out and paid back.
// Pure functions: callers pass `today`.

import { monthsBetween } from "./dates";

export interface SelfLoanEntry {
  id: string;
  kind: "took" | "paid";
  amount: number;
  date: string;
  note: string | null;
}

export interface SelfLoan {
  entries: SelfLoanEntry[];
  /** Took out minus paid back. */
  left: number;
  /** The goal that plans the payback, with its clear-by date. */
  goal: { id: string; clearBy: string | null } | null;
}

/** What's left: everything taken out, less what's been paid back. */
export function selfLoanLeft(entries: SelfLoanEntry[]): number {
  return entries.reduce(
    (s, e) => s + (e.kind === "took" ? e.amount : -e.amount),
    0,
  );
}

/**
 * A month's payback to be clear by `clearBy`: what's left over the months
 * until then, this month included. Null with no date or nothing left.
 */
export function selfLoanPerMonth(
  left: number,
  clearBy: string | null,
  today: string,
): number | null {
  if (!clearBy || left <= 0) return null;
  const months = Math.max(1, monthsBetween(today, clearBy) + 1);
  return Math.ceil(left / months);
}
