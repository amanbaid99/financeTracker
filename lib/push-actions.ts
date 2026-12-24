"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { pushReady, sendPush } from "@/lib/push";

type Result = { ok: true } | { ok: false; error: string };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");
  return { supabase, userId: data.claims.sub };
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().startsWith("https://").max(1000),
  keys: z.object({
    p256dh: z.string().min(20).max(200),
    auth: z.string().min(8).max(100),
  }),
});

/** Saves this phone, so card and bank alerts reach it. */
export async function savePushSubscription(input: unknown): Promise<Result> {
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "This phone gave an address we can't use." };
  const { supabase, userId } = await session();
  const { endpoint, keys } = parsed.data;
  // Same phone again (new keys after a reinstall): replace the old row.
  await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", userId)
    .eq("endpoint", endpoint);
  const res = await supabase.from("push_subscriptions").insert({
    user_id: userId,
    endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
  });
  if (res.error)
    return { ok: false, error: "Couldn't turn them on. Try again." };
  return { ok: true };
}

/** Stops notifications to this phone. */
export async function deletePushSubscription(
  endpoint: string,
): Promise<Result> {
  const { supabase, userId } = await session();
  const res = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", userId)
    .eq("endpoint", endpoint);
  if (res.error)
    return { ok: false, error: "Couldn't turn them off. Try again." };
  return { ok: true };
}

/** One notification to every phone that has them on, to check it works. */
export async function sendTestPush(): Promise<Result> {
  if (!pushReady())
    return { ok: false, error: "Notifications aren't set up yet." };
  const { supabase, userId } = await session();
  const rows = await supabase
    .from("push_subscriptions")
    .select("endpoint,p256dh,auth")
    .eq("user_id", userId);
  if (rows.error || rows.data.length === 0)
    return { ok: false, error: "No phone has notifications on." };
  const { sent, gone } = await sendPush(rows.data, [
    {
      title: "Notifications are on",
      body: "You'll hear about new card spends and bank payments here.",
      url: "/settings",
      tag: "test",
    },
  ]);
  if (gone.length > 0)
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .in("endpoint", gone);
  if (sent === 0)
    return {
      ok: false,
      error: "Couldn't reach your phone. Turn them off and on again.",
    };
  return { ok: true };
}
