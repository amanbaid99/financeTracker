/**
 * Health of the Gmail script that sends card alert emails. The script runs
 * every few hours, so 12 hours without a check means it has stopped.
 */
export const STALE_HOURS = 12;

export type SyncKeyRow = {
  created_at: string;
  last_used_at: string | null;
  last_added: number;
  last_unmatched: string[];
  script_url?: string | null;
};

export type SyncHealth = {
  /** "today, 11:42 pm", or null when the script hasn't checked in yet. */
  lastCheck: string | null;
  /** No check for STALE_HOURS (counted from turning on when it never ran). */
  stale: boolean;
  /** Spends saved on the last check. */
  added: number;
  /** Card endings in alert emails that match no card. */
  unmatched: string[];
  /** Newest spend from email: card name and when. */
  lastSpend: { card: string; when: string } | null;
  /** The script's web app link is saved, so Sync now can call it. */
  canSyncNow: boolean;
  /** The saved web app link, for Settings. */
  scriptUrl: string | null;
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const IST_MS = 330 * 60 * 1000;

/** A timestamp as IST "yyyy-mm-dd" and "h:mm am". */
function istParts(at: string): { day: string; time: string } {
  const d = new Date(new Date(at).getTime() + IST_MS);
  const day = d.toISOString().slice(0, 10);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  const time = `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "am" : "pm"}`;
  return { day, time };
}

/** "today, 9:05 am", "yesterday, 11:42 pm" or "3 Dec, 9:05 am", in IST. */
export function whenIST(at: string, now: string): string {
  const { day, time } = istParts(at);
  const yesterday = new Date(
    new Date(now).getTime() - 86_400_000,
  ).toISOString();
  if (day === istParts(now).day) return `today, ${time}`;
  if (day === istParts(yesterday).day) return `yesterday, ${time}`;
  const [, mo, dd] = day.split("-").map(Number);
  return `${dd} ${MONTHS[mo - 1]}, ${time}`;
}

export function syncHealth(
  key: SyncKeyRow,
  lastSpend: { card: string; at: string } | null,
  now: string,
): SyncHealth {
  const since = key.last_used_at ?? key.created_at;
  const hours =
    (new Date(now).getTime() - new Date(since).getTime()) / 3_600_000;
  return {
    lastCheck: key.last_used_at ? whenIST(key.last_used_at, now) : null,
    stale: hours >= STALE_HOURS,
    added: key.last_added,
    unmatched: key.last_unmatched,
    lastSpend: lastSpend
      ? { card: lastSpend.card, when: whenIST(lastSpend.at, now) }
      : null,
    canSyncNow: Boolean(key.script_url),
    scriptUrl: key.script_url ?? null,
  };
}

/** One line for Status when something needs fixing, else null. */
export function syncWarning(h: SyncHealth): string | null {
  if (h.stale) {
    return h.lastCheck
      ? `Card spends from email last synced ${h.lastCheck}. Check the Gmail script.`
      : "The Gmail script for card spends hasn't run yet.";
  }
  if (h.unmatched.length > 0) return unmatchedText(h.unmatched);
  return null;
}

export function unmatchedText(endings: string[]): string {
  const list = endings.join(", ");
  return endings.length === 1
    ? `Alert emails for a card ending ${list} don't match any card. Add its last 4 digits in Edit card.`
    : `Alert emails for cards ending ${list} don't match any card. Add their last 4 digits in Edit card.`;
}

/** Days with no email spend before a busy card counts as quiet. */
export const QUIET_DAYS = 5;

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/**
 * Cards whose alert emails seem to have stopped: at least 3 email spends in
 * the 30 days up to their last one, and that last one more than QUIET_DAYS
 * ago. A card you rarely use never counts. `days` are IST days of spends.
 * Pure.
 */
export function quietCards(
  cards: { label: string; days: string[] }[],
  today: string,
): { label: string; since: string }[] {
  const quiet: { label: string; since: string }[] = [];
  for (const c of cards) {
    if (!c.days.length) continue;
    const last = c.days.reduce((a, b) => (b > a ? b : a));
    if (dayNumber(today) - dayNumber(last) <= QUIET_DAYS) continue;
    const busy = c.days.filter((d) => dayNumber(last) - dayNumber(d) <= 30);
    if (busy.length >= 3) quiet.push({ label: c.label, since: last });
  }
  return quiet;
}

/** One line for Status about quiet cards, else null. */
export function quietWarning(
  quiet: { label: string; since: string }[],
): string | null {
  if (!quiet.length) return null;
  const [, mo, dd] = quiet[0].since.split("-").map(Number);
  return quiet.length === 1
    ? `No spends from ${quiet[0].label} emails since ${dd} ${MONTHS[mo - 1]}. Check its alert emails still arrive.`
    : `No spends from ${quiet.map((q) => q.label).join(" or ")} emails for over ${QUIET_DAYS} days. Check their alert emails still arrive.`;
}
