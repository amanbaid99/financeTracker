import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isScriptUrl, readSyncReply, type SyncReply } from "@/lib/sync-now";

/**
 * Asks the owner's Gmail script to check now. The script saves new spends
 * through /sync/card-alerts as usual and tells us how many it added. Used by
 * Sync now and by sync on open (app/sync/auto/route.ts).
 */
export async function askScript(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<SyncReply> {
  try {
    const row = await supabase
      .from("card_alert_keys")
      .select("key_hash,script_url")
      .eq("user_id", userId)
      .maybeSingle();
    if (!row.data)
      return {
        ok: false,
        error: "Turn on card spends from email in Settings first.",
      };
    const url = row.data.script_url;
    if (!url || !isScriptUrl(url)) {
      return {
        ok: false,
        error: "Add the script's web app link in Settings first.",
      };
    }
    // Google answers with a redirect to the result, which fetch follows.
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: row.data.key_hash }),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(50_000),
    });
    return readSyncReply(res.status, await res.text());
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return {
      ok: false,
      error: timeout
        ? "The script took too long. It may still finish: refresh in a minute."
        : "Couldn't reach the script. Try again.",
    };
  }
}
