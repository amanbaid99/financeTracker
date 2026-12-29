// Locked SIPs (owner, 29 Dec 2026). Each goal's SIP is set once and stays
// put; the app only checks whether it still gets the goal there, and
// suggests a new amount when it's well off, or in the yearly review month.
// Market moves and imports change the status a little, never the SIP.
// Pure: callers pass today.

import { addMonths } from "./dates";
import { formatINR } from "./format";
import { isReached } from "./goal-aim";
import {
  employerMonthly,
  goalRequiredSip,
  roundUpToStep,
} from "./goal-required-sip";
import { monthYear, type Tone } from "./goal-summary";
import { monthsBetween } from "./dates";
import {
  monthsToReach,
  projectedValue,
  requiredSip,
  type TrackedGoal,
} from "./tracker";

/** On track from here: the locked SIP reaches 90% of the target or more. */
export const ON_TRACK = 0.9;
/** Below this, it asks for a change. In between, a little behind. */
export const NEEDS_CHANGE = 0.75;
/** At or above this, way ahead: it suggests a lower SIP. */
export const WAY_AHEAD = 1.25;
/** The yearly review, when every suggestion shows (April, appraisal time). */
export const DEFAULT_REVIEW_MONTH = 4;

export type LockKind =
  | "reached"
  | "unset"
  | "no-date"
  | "way-ahead"
  | "ahead"
  | "on-track"
  | "behind"
  | "change";

export interface LockStatus {
  kind: LockKind;
  /** One short line for the goal: "On track", "A little behind". */
  text: string;
  tone: Tone;
  /** What it needs a month now, rounded up to ₹500 (null: can't tell). */
  needed: number | null;
  /** Shown as "Suggested ₹X" only when it's worth acting on. */
  suggest: number | null;
}

/** Whether today is in the yearly review month (1 to 12). */
export const inReview = (today: string, month: number) =>
  Number(today.slice(5, 7)) === month;

/**
 * How a goal does on its locked SIP. Dated goals compare where the locked
 * SIP (plus what your employer pays in) gets you by the date with the
 * target. Funds, bills funds and loans compare it with what they need.
 */
/**
 * Months until your SIPs start (owner, 29 Dec 2026: they start in the first
 * week of February). Zero once the date has passed or with none set.
 */
export function waitMonths(today: string, startsOn?: string | null): number {
  if (!startsOn || startsOn <= today) return 0;
  return Math.max(0, monthsBetween(today, startsOn));
}

/**
 * A dated goal's value after `m` months: what's saved and your employer's
 * part grow from now, your own SIP only from the month it starts.
 */
function valueAt(g: TrackedGoal, own: number, m: number, wait: number) {
  const employer = Math.round(employerMonthly(g));
  return (
    projectedValue(g.current, employer, g.returnPct, m) +
    (m > wait ? projectedValue(0, own, g.returnPct, m - wait) : 0)
  );
}

/** What a dated goal needs a month from your SIP, when it starts later. */
function neededAfterWait(g: TrackedGoal, wait: number): number | null {
  if (g.months === null || g.months <= 0) return null;
  const paying = g.months - wait;
  if (paying <= 0) return null;
  const gap = g.futureTarget - valueAt(g, 0, g.months, wait);
  return gap <= 0 ? 0 : roundUpToStep(requiredSip(gap, 0, g.returnPct, paying));
}

export function lockedStatus(
  g: TrackedGoal,
  locked: number,
  today: string,
  review = false,
  /** When your SIPs start, yyyy-mm-dd. Until then they don't count. */
  startsOn?: string | null,
): LockStatus {
  const wait = waitMonths(today, startsOn);
  const dated = g.type !== "savings_fund" && !g.billsFund;
  const needed =
    wait > 0 && dated ? neededAfterWait(g, wait) : goalRequiredSip(g);
  const offer = (kind: LockKind) =>
    needed !== null &&
    needed !== locked &&
    (kind === "change" || kind === "way-ahead" || kind === "unset" || review)
      ? needed
      : null;
  const make = (kind: LockKind, text: string, tone: Tone): LockStatus => ({
    kind,
    text,
    tone,
    needed,
    suggest: offer(kind),
  });
  // Funds and bills funds keep taking money every month: never "reached".
  if (g.type !== "savings_fund" && !g.billsFund && isReached(g))
    return { ...make("reached", "Reached", "success"), suggest: null };
  if (locked <= 0 && (needed ?? 0) > 0)
    return make("unset", "No SIP set yet", "warning");
  // A fund or bills fund needs a set amount a month.
  if (g.type === "savings_fund" || g.billsFund) {
    const need = needed ?? 0;
    if (locked >= need) return make("on-track", "On track", "success");
    return locked >= need * ON_TRACK
      ? make("behind", "A little behind", "warning")
      : make("change", "Needs a change", "danger");
  }
  if (g.months === null || g.months <= 0 || g.futureTarget <= 0)
    return make("no-date", "Add a date to check this SIP", "muted");
  const share = valueAt(g, locked, g.months, wait) / g.futureTarget;
  if (share >= WAY_AHEAD) return make("way-ahead", "Way ahead", "success");
  if (share >= 1) {
    const m =
      wait > 0
        ? reachMonth(g, locked, wait)
        : monthsToReach(
            g.futureTarget,
            g.current,
            locked + Math.round(employerMonthly(g)),
            g.returnPct,
          );
    if (m !== null && m < g.months)
      return make(
        "ahead",
        `Ahead, reaches it by ${monthYear(addMonths(today, m))}`,
        "success",
      );
    return make("on-track", "On track", "success");
  }
  if (share >= ON_TRACK) return make("on-track", "On track", "success");
  if (share >= NEEDS_CHANGE)
    return make("behind", "A little behind", "warning");
  return make("change", "Needs a change", "danger");
}

/** First month the goal is reached, counting the wait, or null. */
function reachMonth(g: TrackedGoal, own: number, wait: number): number | null {
  for (let m = 1; m <= 600; m++)
    if (valueAt(g, own, m, wait) >= g.futureTarget) return m;
  return null;
}

/** "Suggested ₹12,500 a month", or "Way ahead: ₹8,000 a month is enough". */
export function suggestText(s: LockStatus): string | null {
  if (s.suggest === null) return null;
  return s.kind === "way-ahead"
    ? `${formatINR(s.suggest)} a month is enough`
    : `Suggested ${formatINR(s.suggest)} a month`;
}

/**
 * A suggested amount spread over a goal's holdings: equal parts in ₹500
 * steps, the last one takes the rest, so they add up to it exactly.
 */
export function spreadSuggestion(total: number, n: number): number[] {
  if (n <= 0) return [];
  const each = Math.floor(total / n / 500) * 500;
  return Array.from({ length: n }, (_, i) =>
    i === n - 1 ? total - each * (n - 1) : each,
  );
}

/** For a loan row: what closing it by its date needs a month. */
export function loanStatus(locked: number, exact: number): LockStatus {
  const need = roundUpToStep(exact);
  const base = { needed: need };
  if (locked <= 0)
    return {
      ...base,
      kind: "unset",
      text: "No SIP set yet",
      tone: "warning",
      suggest: need,
    };
  if (locked >= need)
    return {
      ...base,
      kind: "on-track",
      text: "On track",
      tone: "success",
      suggest: null,
    };
  return locked >= need * ON_TRACK
    ? {
        ...base,
        kind: "behind",
        text: "A little behind",
        tone: "warning",
        suggest: null,
      }
    : {
        ...base,
        kind: "change",
        text: "Needs a change",
        tone: "danger",
        suggest: need,
      };
}
