// How the Goals list labels and groups each goal. Presentation only: the
// plan and its calculations never read these.

import { type Tone } from "./goal-summary";
import type { TrackedGoal } from "./tracker";

export interface GoalStatus {
  label: string;
  tone: Tone;
}

export type Horizon =
  "month" | "quarter" | "half" | "year" | "five" | "beyond" | "ongoing";

/** Time groups on the Goals list, nearest first, with their headings. */
export const HORIZONS: { key: Horizon; title: string }[] = [
  { key: "month", title: "Next month" },
  { key: "quarter", title: "This quarter" },
  { key: "half", title: "Next 6 months" },
  { key: "year", title: "Within a year" },
  { key: "five", title: "1 to 5 years" },
  { key: "beyond", title: "5+ years" },
  { key: "ongoing", title: "No fixed date" },
];

const DAY = 24 * 3600 * 1000;

/** When a goal next needs money: its date, or a bills fund's next payment. */
export function horizonDate(g: TrackedGoal): string | null {
  if (g.billsFund) return g.billsFund.upcoming[0]?.date ?? null;
  return g.targetDate;
}

/** Which time group a goal falls in. A date already passed counts as next month. */
export function horizonGroup(g: TrackedGoal, today: string): Horizon {
  const date = horizonDate(g);
  if (!date) return "ongoing";
  const days = (Date.parse(date) - Date.parse(today)) / DAY;
  if (days <= 31) return "month";
  if (days <= 92) return "quarter";
  if (days <= 183) return "half";
  if (days <= 366) return "year";
  if (days <= 5 * 365.25) return "five";
  return "beyond";
}

/** Sort rank: nearer groups first. */
export const horizonRank = (h: Horizon) =>
  HORIZONS.findIndex((x) => x.key === h);

export interface GapOptions {
  /** Extra a month, beyond what's going in and the plan, to keep the date and target. */
  moreMonthly: number;
  /** Nothing going in yet, so it's "start" rather than "more". */
  fromZero: boolean;
}
