import { addMonths } from "./dates";
import { formatINR } from "./format";
import { isReached } from "./goal-aim";
import { monthYear, type Tone } from "./goal-summary";
import { monthsToReach, type TrackedGoal } from "./tracker";

/** "5 months" or "2 years 3 months". */
function span(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  return [y > 0 && part(y, "year"), m > 0 && part(m, "month")]
    .filter(Boolean)
    .join(" ");
}

/**
 * When a saving goal is reached if your SIPs on it stay as they are, at the
 * goal's own expected return. A rough guide: a dated goal aims for its target
 * on that date. Null for loans, bills funds, goals already reached and goals with no SIP.
 */
export function reachEstimate(
  g: TrackedGoal,
  today: string,
): { text: string; tone: Tone } | null {
  if (g.loanState || g.billsFund || g.type === "savings_fund" || isReached(g))
    return null;
  // No SIP: say nothing (owner, 19 Dec 2026).
  if (g.monthlySip <= 0) return null;
  const m = monthsToReach(g.futureTarget, g.current, g.monthlySip, g.returnPct);
  const pace = `At ${formatINR(g.monthlySip)} a month`;
  if (m === null)
    return { text: `${pace}, not within 50 years.`, tone: "danger" };
  const by = `${pace}, you reach it by ${monthYear(addMonths(today, m))}`;
  if (g.months === null) return { text: `${by}.`, tone: "muted" };
  if (m <= g.months) return { text: `${by}, on time.`, tone: "success" };
  return { text: `${by}, ${span(m - g.months)} late.`, tone: "warning" };
}
