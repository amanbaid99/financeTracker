"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isScriptUrl, readSyncReply, type SyncReply } from "@/lib/sync-now";

type Result = { ok: true; key?: string } | { ok: false; error: string };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");
  return { supabase, userId: data.claims.sub };
}

/**
 * A new private key for the Gmail script. Replaces any old key, so an old
 * script stops working. Only its hash is saved; the key is shown once.
 */
export async function createAlertKey(): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const key = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(key, "utf8").digest("hex");
    // Keep the web app link: a new version of the same deployment keeps it.
    const old = await supabase
      .from("card_alert_keys")
      .select("script_url")
      .eq("user_id", userId)
      .maybeSingle();
    await supabase.from("card_alert_keys").delete().eq("user_id", userId);
    const res = await supabase.from("card_alert_keys").insert({
      user_id: userId,
      key_hash: hash,
      script_url: old.data?.script_url ?? null,
    });
    if (res.error) throw new Error("Couldn't turn it on. Try again.");
    revalidatePath("/settings");
    return { ok: true, key };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Something went wrong",
    };
  }
}

/** Stops the Gmail script: its key no longer works. */
export async function deleteAlertKey(): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const res = await supabase
      .from("card_alert_keys")
      .delete()
      .eq("user_id", userId);
    if (res.error) throw new Error("Couldn't turn it off. Try again.");
    revalidatePath("/settings");
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Something went wrong",
    };
  }
}

/** Saves the link to the script published as a web app, for Sync now. */
export async function saveScriptUrl(url: string): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const clean = url.trim();
    if (clean && !isScriptUrl(clean)) {
      throw new Error(
        "That isn't a web app link. It starts with https://script.google.com/macros/s/ and ends with /exec.",
      );
    }
    const res = await supabase
      .from("card_alert_keys")
      .update({ script_url: clean || null })
      .eq("user_id", userId)
      .select("user_id");
    if (res.error || !res.data?.length)
      throw new Error("Couldn't save the link. Try again.");
    revalidatePath("/settings");
    revalidatePath("/cards", "layout");
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Something went wrong",
    };
  }
}

/**
 * Asks the Gmail script to check now. The script saves new spends through
 * /sync/card-alerts as usual and tells us how many it added.
 */
export async function syncNow(): Promise<SyncReply> {
  try {
    const { supabase, userId } = await session();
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
    const reply = readSyncReply(res.status, await res.text());
    if (reply.ok) revalidatePath("/cards", "layout");
    return reply;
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
