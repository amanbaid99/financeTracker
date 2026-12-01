import { orderGoals } from "./goal-order";
import type { TrackedGoal } from "./tracker";
import { headlineMilestone, milestoneState, type Card } from "./cards";
import { cardEmis, loanView, type Loan } from "./loans";
import { addMonths } from "./dates";
import { formatDate, formatINR } from "./format";
import { goalStatus } from "./goal-status";
import type { UpdateDue } from "./updates";

/** Every unfinished goal, in the same priority order as Goals. */
export function focusGoals(goals: TrackedGoal[], today: string) {
  return orderGoals(goals, today).filter((g) => g.status !== "reached");
}

/**
 * One open milestone per card (the one ending soonest), soonest first.
 * Reached and missed milestones are left out.
 */
export function cardMilestones(cards: Card[], loans: Loan[], today: string) {
  return cards
    .flatMap((card) => {
      const states = card.milestones
        .filter((m) => m.target > 0)
        .map((m) =>
          milestoneState(m, today, {
            ...card,
            emiPerBill: cardEmis(loans, card.id, today),
          }),
        )
        .filter((st) => st.status !== "achieved" && st.status !== "missed");
      const state = headlineMilestone(states);
      return state ? [{ card, state }] : [];
    })
    .sort(
      (a, b) =>
        (a.state.end ?? "9999").localeCompare(b.state.end ?? "9999") ||
        a.state.remaining - b.state.remaining,
    );
}

// ---- Home redesign: status, this month, coming up. Pure; callers pass today.

const dayNum = (iso: string) =>
  Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) /
  86400000;
const daysUntil = (from: string, to: string) =>
  Math.round(dayNum(to) - dayNum(from));
const shortDate = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");

export interface Payment {
  key: string;
  name: string;
  amount: number;
  date: string;
  kind: "card" | "emi";
  overdue: boolean;
  href: string;
}

/**
 * Loan EMIs due within `days`. Card bills aren't tracked as paid or unpaid
 * here, and EMIs of loans on a card are part of that card's bill.
 */
export function upcomingPayments(
  loans: Loan[],
  today: string,
  days = 30,
): Payment[] {
  const out: Payment[] = [];
  for (const l of loans) {
    if (l.cardId) continue;
    const next = loanView(l, today).next;
    if (next && daysUntil(today, next.date) <= days)
      out.push({
        key: `emi-${l.id}-${next.date}`,
        name: `${l.name} EMI`,
        amount: next.amount,
        date: next.date,
        kind: "emi",
        overdue: false,
        href: "/assets",
      });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export type HomeTone = "success" | "warning" | "danger";

/** One line on whether you're okay, and why not when you aren't. */
export function homeStatus({
  payments,
  goals,
  today,
}: {
  payments: Payment[];
  goals: TrackedGoal[];
  today: string;
}): { tone: HomeTone; text: string } {
  const late = payments.find((p) => p.overdue);
  if (late)
    return {
      tone: "danger",
      text: `${late.name} of ${formatINR(late.amount)} was due ${shortDate(late.date)}.`,
    };
  for (const g of focusGoals(goals, today)) {
    const s = goalStatus(g, today);
    if (s.tone !== "danger" && s.tone !== "warning") continue;
    const short = g.cover?.short ?? 0;
    const when = g.billsFund?.short?.by ?? g.targetDate;
    const amount = g.billsFund?.short?.amount ?? short;
    return {
      tone: s.tone,
      text:
        amount > 0
          ? `${g.name} is ${formatINR(amount)} short${when ? ` by ${formatDate(when)}` : ""}.`
          : `${g.name} is behind. Open it to see what helps.`,
    };
  }
  return { tone: "success", text: "You're on track." };
}

/** Months of essential costs the emergency fund covers, or null without one. */
export function emergencyMonths(
  goals: TrackedGoal[],
  essentialsMonthly: number,
): number | null {
  const g = goals.find((x) => x.type === "emergency_fund"||(x.emergencyReserve??0)>0);
  if (!g || essentialsMonthly <= 0) return null;
  return Math.floor(((g.emergencyReserve?Math.min(g.current,g.emergencyReserve):g.current) / essentialsMonthly) * 10) / 10;
}

/**
 * Card bills to log: from the 1st of each month, last month's bill for any
 * card that doesn't have one yet. Stays until they're all logged.
 */
export function cardBillNudge(
  cards: Card[],
  today: string,
): { missing: number; month: string } | null {
  const month = addMonths(`${today.slice(0, 7)}-01`, -1);
  const missing = cards.filter(
    (c) => !c.bills.some((b) => b.month === month),
  ).length;
  return missing ? { missing, month } : null;
}

/** Everything to do this month. Card statements have their own line on Home. */
export function thisMonth(updates: UpdateDue[]): UpdateDue[] {
  return updates.filter((u) => !u.key.startsWith("statement:"));
}

export interface NetWorthChange {
  /** Net worth now minus net worth on `since`, from recorded updates. */
  amount: number;
  since: string;
}

/**
 * Change in net worth over about a month, from the daily history the
 * database keeps when holdings or loans are updated. Uses the latest record
 * on or before a month ago, or the oldest one if it's at least a week old.
 * Null with too little history or no change.
 */
export function netWorthChange(
  rows: { day: string; assets: number; liabilities: number }[],
  today: string,
): NetWorthChange | null {
  const sorted = [...rows].filter((r) => r.day <= today).sort((a, b) => a.day.localeCompare(b.day));
  if (sorted.length < 2) return null;
  const latest = sorted.at(-1)!;
  const cutoff = addMonths(today, -1);
  const base =
    [...sorted].reverse().find((r) => r.day <= cutoff) ??
    (daysUntil(sorted[0].day, today) >= 7 ? sorted[0] : null);
  if (!base || base === latest) return null;
  const net = (r: { assets: number; liabilities: number }) => r.assets - r.liabilities;
  const amount = Math.round(net(latest) - net(base));
  return amount ? { amount, since: base.day } : null;
}
