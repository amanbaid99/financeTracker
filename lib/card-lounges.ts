// Free lounge visits left, from the allowances you typed on the card and the
// visits you logged. Domestic and international each have a count and a
// period: calendar month, calendar quarter, or year (your card year when its
// start is set, else the calendar year). Nothing is filled in for you. Pure:
// callers pass today.

import type { Card } from "./cards";

export const LOUNGE_KINDS = ["domestic", "international"] as const;
export type LoungeKind = (typeof LOUNGE_KINDS)[number];
export const LOUNGE_PERIODS = ["month", "quarter", "year"] as const;
export type LoungePer = (typeof LOUNGE_PERIODS)[number];

/** Null: not added. Empty: no lounge access. */
export type LoungeAllowances = Partial<
  Record<LoungeKind, { count: number; per: LoungePer }>
>;

export const KIND_LABEL: Record<LoungeKind, string> = {
  domestic: "Domestic",
  international: "International",
};
export const PER_LABEL: Record<LoungePer, string> = {
  month: "a month",
  quarter: "a quarter",
  year: "a year",
};

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Reads the saved JSON, dropping anything that isn't a valid allowance. */
export function readAllowances(raw: unknown): LoungeAllowances | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: LoungeAllowances = {};
  for (const k of LOUNGE_KINDS) {
    const r = (raw as Record<string, unknown>)[k] as
      | { count?: unknown; per?: unknown }
      | undefined;
    if (
      r &&
      typeof r.count === "number" &&
      Number.isInteger(r.count) &&
      r.count >= 1 &&
      r.count <= 99 &&
      LOUNGE_PERIODS.includes(r.per as LoungePer)
    )
      out[k] = { count: r.count, per: r.per as LoungePer };
  }
  return out;
}

/** The period containing today: its first and last day and a short label. */
export function periodOf(
  per: LoungePer,
  today: string,
  yearStart: string | null = null,
) {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  if (per === "month")
    return {
      start: `${y}-${pad(m)}-01`,
      end: `${y}-${pad(m)}-${lastDay(y, m)}`,
      label: `${MONTHS[m - 1]} ${y}`,
    };
  if (per === "quarter") {
    const m1 = Math.floor((m - 1) / 3) * 3 + 1;
    return {
      start: `${y}-${pad(m1)}-01`,
      end: `${y}-${pad(m1 + 2)}-${lastDay(y, m1 + 2)}`,
      label: `${MONTHS[m1 - 1]} to ${MONTHS[m1 + 1]}`,
    };
  }
  if (!yearStart)
    return { start: `${y}-01-01`, end: `${y}-12-31`, label: `${y}` };
  // Card year: from the start's month and day this year, or last year if
  // that's still ahead.
  const sm = Number(yearStart.slice(5, 7));
  const sd = Math.min(Number(yearStart.slice(8, 10)), 28);
  const thisYear = `${y}-${pad(sm)}-${pad(sd)}`;
  const sy = thisYear <= today ? y : y - 1;
  const start = `${sy}-${pad(sm)}-${pad(sd)}`;
  const endDate = new Date(Date.UTC(sy + 1, sm - 1, sd - 1));
  const end = endDate.toISOString().slice(0, 10);
  const short = (iso: string) =>
    `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
  return {
    start,
    end,
    label: `till ${short(end)} ${sy + 1}`,
  };
}

/** Visits logged before types existed count as domestic. */
const kindOf = (ruleId: string): LoungeKind | null =>
  ruleId === "domestic" || ruleId === "quarter"
    ? "domestic"
    : ruleId === "international"
      ? "international"
      : null;

export function loungesLeft(card: Card, today: string) {
  const allowances = card.loungeAllowances ?? null;
  const visits = card.loungeVisits ?? [];
  const rows = LOUNGE_KINDS.flatMap((kind) => {
    const a = allowances?.[kind];
    if (!a) return [];
    const period = periodOf(a.per, today, card.yearStart);
    const mine = visits.filter(
      (v) =>
        kindOf(v.ruleId) === kind &&
        v.date >= period.start &&
        v.date <= period.end,
    );
    const used = mine.reduce((s, v) => s + v.visits, 0);
    return [
      {
        kind,
        count: a.count,
        per: a.per,
        used,
        left: Math.max(0, a.count - used),
        period,
      },
    ];
  });
  const history = visits
    .map((v) => ({ ...v, kind: kindOf(v.ruleId) }))
    .filter((v): v is typeof v & { kind: LoungeKind } => v.kind !== null)
    .sort((a, b) => b.date.localeCompare(a.date));
  return {
    /** Not added yet, no access, or at least one allowance. */
    status: allowances === null ? "unset" : rows.length === 0 ? "none" : "set",
    rows,
    history,
  } as const;
}
