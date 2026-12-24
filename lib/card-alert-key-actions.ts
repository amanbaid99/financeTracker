"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isScriptUrl, type SyncReply } from "@/lib/sync-now";
import { askScript } from "@/lib/sync-script";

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
 * Sync now: asks the Gmail script to check straight away, whenever the last
 * sync was. It also counts as a sync for sync on open (claim_sync).
 */
export async function syncNow(): Promise<SyncReply> {
  const { supabase, userId } = await session();
  await supabase.rpc("claim_sync", { p_force: true });
  const reply = await askScript(supabase, userId);
  if (reply.ok) revalidatePath("/cards", "layout");
  return reply;
}
