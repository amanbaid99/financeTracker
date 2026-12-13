// "Where should ₹10,000 go?" questions are answered by the app's own planner,
// not by the AI's arithmetic. The AI only explains the split. This file finds
// such questions, works out the split, and checks the AI's numbers after.

import { formatINR } from "@/lib/format";
import { monthYear } from "@/lib/goal-summary";
import { splitAmount } from "@/lib/goal-split";
import type { TrackedGoal } from "@/lib/tracker";

export type Frequency = "once" | "monthly" | "unknown";

export interface AmountQuestion {
  amount: number;
  frequency: Frequency;
}

/** ₹10,000 / 10k / 10000 / 1.5L / 2 lakh / 1 crore → rupees. */
export function parseRupees(text: string): number | null {
  const m = text
    .replace(/,/g, "")
    .match(
      /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|l|lakh|lakhs|lac|cr|crore|crores)?\b/i,
    );
  if (!m) return null;
  const n = Number(m[1]);
  const unit = (m[2] ?? "").toLowerCase();
  const mult =
    unit.startsWith("k") || unit === "thousand"
      ? 1e3
      : unit.startsWith("l")
        ? 1e5
        : unit.startsWith("c")
          ? 1e7
          : 1;
  const v = Math.round(n * mult);
  return v >= 100 ? v : null;
}

/**
 * A question about where to put an amount, or null. Questions about taking
 * money out ("I need ₹50,000, where should it come from?") aren't these.
 */
export function amountQuestion(text: string): AmountQuestion | null {
  const t = text.toLowerCase();
  if (
    /come from|take (it )?out|withdraw|need .* for|pay for|redeem|sell/.test(t)
  )
    return null;
  // A bare reply to "once or every month?" counts too.
  const reply =
    /^\s*(₹|rs\.?)?\s*[\d,.]+\s*(k|l|lakh|cr)?\s*(once|one[- ]time|every month|a month|monthly)\s*$/.test(
      t,
    );
  if (
    !reply &&
    !/where|invest|put|park|save|allocate|go\b|should i do|use/.test(t)
  )
    return null;
  const amount = parseRupees(t);
  if (!amount) return null;
  const frequency: Frequency =
    /(a|per|every|each)\s+month|monthly|\/\s*mo|\bsip\b/.test(t)
      ? "monthly"
      : /one[- ]?time|\bonce\b|lump|bonus|right now|\btoday\b|extra cash|got ₹|received/.test(
            t,
          )
        ? "once"
        : "unknown";
  return { amount, frequency };
}

/** The quick replies when it isn't clear whether the amount repeats. */
export function frequencyChoices(amount: number): string[] {
  return [`${formatINR(amount)} once`, `${formatINR(amount)} every month`];
}

export interface Split {
  facts: string;
  /** Every rupee figure the app worked out, for checking the reply. */
  numbers: number[];
  /** Nothing to split: every goal already gets what it needs. */
  empty: boolean;
}

/**
 * Splits the amount with the app's one planner (lib/goal-split.ts),
 * described with codes (never names) for the AI.
 */
export function splitFacts(opts: {
  q: AmountQuestion & { frequency: "once" | "monthly" };
  goals: TrackedGoal[];
  todayISO: string;
  codeOf: Record<string, string>;
  availableMonthlySavings?: number;
}): Split {
  const { q, goals, codeOf } = opts;
  const cap =
    q.frequency === "monthly" && opts.availableMonthlySavings !== undefined
      ? Math.min(q.amount, opts.availableMonthlySavings)
      : q.amount;
  const plan = splitAmount(goals, cap, q.frequency);
  const what = q.frequency === "once" ? "" : " a month";
  const lines = [
    `The app's split for ${formatINR(q.amount)} ${q.frequency === "once" ? "as a one-time amount" : "a month"} (worked out by the app; explain it, don't change it). The emergency fund and bills come first, then goals by date, each up to what it still needs; whatever is left goes to the goal with the furthest date:`,
  ];
  const numbers = [q.amount];
  if (cap < q.amount) {
    numbers.push(cap);
    lines.push(
      `Only ${formatINR(cap)} is available within the current budget. The requested amount is capped; update the budget before planning more.`,
    );
  }
  for (const part of plan.parts) {
    numbers.push(part.amount);
    lines.push(
      part.extra > 0
        ? `- ${formatINR(part.amount)}${what} for ${codeOf[part.goal.id]}, the furthest goal (${formatINR(part.extra)} of it is the rest, beyond what it needs).`
        : `- ${formatINR(part.amount)}${what} for ${codeOf[part.goal.id]}.`,
    );
    if (part.extra > 0) numbers.push(part.extra);
  }
  for (const part of plan.parts) {
    const after = afterLine(part.goal);
    lines.push(`- Before this, ${codeOf[part.goal.id]} is ${after.text}.`);
    numbers.push(...after.numbers);
  }
  if (plan.left > 0) {
    numbers.push(plan.left);
    lines.push(
      `- ${formatINR(plan.left)} is left over: no goal needs more right now.`,
    );
  }
  if (plan.stillShort > 0) {
    numbers.push(plan.stillShort);
    lines.push(
      `- Even so, goals still need ${formatINR(plan.stillShort)}${what} more in total.`,
    );
  }
  return { facts: lines.join("\n"), numbers, empty: plan.parts.length === 0 };
}

/** Where a goal stands after the split, without any names the user typed. */
function afterLine(g: TrackedGoal): { text: string; numbers: number[] } {
  if (g.billsFund) {
    const short = g.billsFund.short;
    return short
      ? {
          text: `still ${formatINR(short.amount)} short for its planned payments`,
          numbers: [short.amount],
        }
      : {
          text: "covered for every planned payment in the next year",
          numbers: [],
        };
  }
  if (g.status === "reached") return { text: "fully funded", numbers: [] };
  if (g.status === "behind" || g.extraSipNeeded > 0)
    return {
      text: `still ${formatINR(g.extraSipNeeded)} a month short of being on time`,
      numbers: [g.extraSipNeeded],
    };
  return {
    text: g.targetDate ? `on track for ${monthYear(g.targetDate)}` : "on track",
    numbers: [],
  };
}

/** Rupee amounts and percentages written in a reply. */
function figures(text: string): { rupees: number[]; percents: number[] } {
  const rupees: number[] = [];
  for (const m of text.matchAll(
    /₹\s?([\d,]+(?:\.\d+)?)\s*(k|l|lakh|lakhs|cr|crore)?\b/gi,
  )) {
    const v = parseRupees(m[0]);
    if (v) rupees.push(v);
  }
  const percents = [...text.matchAll(/(\d+(?:\.\d+)?)\s?%/g)].map((m) =>
    Number(m[1]),
  );
  return { rupees, percents };
}

/**
 * Figures in the reply that aren't in the facts (or the question). Each
 * must be within 2% of a known figure, to allow for rounding.
 */
export function unsupportedFigures(
  reply: string,
  facts: string,
  extra: number[] = [],
): string[] {
  const known = figures(facts);
  const rupees = [...known.rupees, ...extra];
  const near = (v: number, list: number[]) =>
    list.some((k) => Math.abs(v - k) <= Math.max(100, Math.abs(k) * 0.02));
  const r = figures(reply);
  const bad: string[] = [];
  for (const v of r.rupees) if (!near(v, rupees)) bad.push(formatINR(v));
  for (const p of r.percents)
    if (!known.percents.some((k) => Math.abs(k - p) <= 0.5)) bad.push(`${p}%`);
  return [...new Set(bad)];
}
