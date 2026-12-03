// Lounge visits left this quarter, from the allowance you typed on the card
// and the visits you logged. Calendar quarters (Jan to Mar, ...). Nothing is
// filled in for you. Pure: callers pass today.

import type { Card } from "./cards";

/** rule_id for visits against the quarterly allowance. */
export const QUARTER_RULE = "quarter";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

export function quarterOf(today: string) {
  const y = Number(today.slice(0, 4));
  const q = Math.floor((Number(today.slice(5, 7)) - 1) / 3);
  const m1 = q * 3 + 1;
  const last = new Date(Date.UTC(y, m1 + 2, 0)).getUTCDate();
  return {
    start: `${y}-${String(m1).padStart(2, "0")}-01`,
    end: `${y}-${String(m1 + 2).padStart(2, "0")}-${last}`,
    label: `${MONTHS[m1 - 1]} to ${MONTHS[m1 + 1]}`,
  };
}

export function loungesLeft(card: Card, today: string) {
  const allowance = card.loungesPerQuarter ?? null;
  const q = quarterOf(today);
  const visits = (card.loungeVisits ?? []).filter(
    (v) => v.ruleId === QUARTER_RULE && v.date >= q.start && v.date <= q.end,
  );
  const used = visits.reduce((s, v) => s + v.visits, 0);
  return {
    allowance,
    used,
    left: allowance === null ? null : Math.max(0, allowance - used),
    visits,
    quarter: q,
  };
}
