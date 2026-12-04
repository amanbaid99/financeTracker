/**
 * Sync now: the app asks the owner's Gmail script, published as a Google Apps
 * Script web app, to check Gmail straight away. Only web app links on
 * script.google.com are called, so the app can't be pointed anywhere else.
 */
export const SCRIPT_URL_RE =
  /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;

export function isScriptUrl(url: string): boolean {
  return SCRIPT_URL_RE.test(url);
}

export type SyncReply =
  | { ok: true; added: number; unmatched: string[] }
  | { ok: false; error: string };

const NOT_A_WEB_APP =
  "The script didn't answer. Check it's deployed as a web app with access for Anyone.";

/** Reads what the script sent back. Google shows an HTML page when the deployment is wrong. */
export function readSyncReply(status: number, text: string): SyncReply {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: NOT_A_WEB_APP };
  }
  if (status !== 200 || !data || typeof data !== "object") {
    return { ok: false, error: NOT_A_WEB_APP };
  }
  const d = data as { error?: unknown; added?: unknown; unmatched?: unknown };
  if (d.error === "Wrong token") {
    return {
      ok: false,
      error:
        "The script has an old key. Copy a new script from Settings and paste it in.",
    };
  }
  if (d.error === "Busy") {
    return {
      ok: false,
      error: "The script is already checking. Try again in a minute.",
    };
  }
  if (typeof d.error === "string") {
    return {
      ok: false,
      error: "The script couldn't check Gmail. Try again in a minute.",
    };
  }
  if (typeof d.added !== "number") return { ok: false, error: NOT_A_WEB_APP };
  const unmatched = Array.isArray(d.unmatched)
    ? d.unmatched.filter((u): u is string => typeof u === "string")
    : [];
  return { ok: true, added: d.added, unmatched };
}

/** "2 new spends added" or "No new spends". */
export function syncResultText(added: number): string {
  if (added === 0) return "No new spends.";
  return `${added} new spend${added === 1 ? "" : "s"} added.`;
}

/** " Card ending 1234 matched no card." or "". */
export function unmatchedNote(endings: string[]): string {
  if (endings.length === 0) return "";
  return ` Card ending ${endings.join(", ")} matched no card.`;
}
