// Guilt-free money until salary (owner, 31 Dec 2026; from Overall since
// 1 Jan 2027). Overall (the bank plus Credit, the self loan included, less
// everything you owe, card outstanding included) less the least you need a
// day for every day to salary, kept for food and travel. Spending only the
// daily amount leaves it where it is; extras bring it down. Pure: callers
// pass today (IST).

import { nextPayday } from "./payday";

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 864e5;

export interface GuiltFree {
  /** yyyy-mm-dd of the next salary. */
  payday: string;
  /** Days to salary: today up to the day before. */
  days: number;
  /** The least you need a day; null when not set on Budget. */
  floor: number | null;
  /** Kept for food and travel: floor times days. */
  kept: number;
  /** Guilt-free left, never below 0. */
  left: number;
  /** How much food and travel isn't covered: 0 when it all is. */
  short: number;
}

export function guiltFree({
  overall,
  today,
  floor,
  cameEarly = false,
}: {
  /** Overall on Status. */
  overall: number;
  today: string;
  floor: number | null | undefined;
  cameEarly?: boolean;
}): GuiltFree {
  const payday = nextPayday(today, cameEarly);
  const days = Math.max(1, dayNumber(payday) - dayNumber(today));
  const kept = (floor || 0) * days;
  const free = overall - kept;
  return {
    payday,
    days,
    floor: floor || null,
    kept,
    left: Math.max(0, free),
    short: Math.max(0, -free),
  };
}
