"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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
    await supabase.from("card_alert_keys").delete().eq("user_id", userId);
    const res = await supabase
      .from("card_alert_keys")
      .insert({ user_id: userId, key_hash: hash });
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
