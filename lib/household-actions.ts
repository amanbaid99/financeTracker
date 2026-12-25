"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { userMayPay } from "@/lib/ai/budget";
import { openRouterSettings } from "@/lib/ai/openrouter";
import { sharedRouter } from "@/lib/ai/router";
import { maskPersonal } from "@/lib/card-extract";
import { todayIST } from "@/lib/dates";
import { hasType, householdTypes } from "@/lib/household";
import { HOUSEHOLD_PROMPT, parseDrafts, type Draft } from "@/lib/household-ai";
import { loadHousehold } from "@/lib/household-data";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");
  return { supabase, userId: data.claims.sub };
}

const entrySchema = z.object({
  kind: z.enum(["spent", "mom_paid", "to_mom", "deducted"]),
  amount: z.number().int().min(1, "add an amount").max(1e8, "that's too large"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().max(30).nullable(),
  note: z.string().trim().max(200).nullable(),
  counts: z.boolean(),
});
type EntryInput = z.input<typeof entrySchema>;

/** The row to save: a type only on spends, Count with Mom only on yours. */
function row(v: z.infer<typeof entrySchema>) {
  return {
    kind: v.kind,
    amount: v.amount,
    on_date: v.date,
    category: hasType(v.kind) ? v.category || null : null,
    note: v.note || null,
    counts: v.kind === "spent" ? v.counts : true,
  };
}

type Supabase = Awaited<ReturnType<typeof session>>["supabase"];

/** A spend on the owner's home card; anything else is refused. */
async function homeCardSpend(
  supabase: Supabase,
  userId: string,
  txnId: string,
): Promise<string> {
  const id = z.string().uuid().parse(txnId);
  const [settings, txn] = await Promise.all([
    supabase
      .from("settings")
      .select("household_card_id")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("card_transactions")
      .select("card_id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (
    !txn.data ||
    !settings.data?.household_card_id ||
    txn.data.card_id !== settings.data.household_card_id
  )
    throw new Error("That spend isn't on your home card.");
  return id;
}

/**
 * Picks the card kept for home spends (or none). Its spends from today on
 * show on Household by themselves; changing card starts again from today.
 */
export async function setHouseholdCard(cardId: string | null): Promise<Result> {
  try {
    const id = z.string().uuid().nullable().parse(cardId);
    const { supabase, userId } = await session();
    const res = await supabase
      .from("settings")
      .update({
        household_card_id: id,
        household_card_since: id ? todayIST() : null,
      })
      .eq("user_id", userId);
    if (res.error) throw new Error(res.error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

function done(): Result {
  // The balance shows on Status (big number, Coming back to you) too.
  revalidatePath("/cards", "layout");
  return { ok: true };
}

function fail(e: unknown): Result {
  if (e instanceof z.ZodError)
    return { ok: false, error: `Check the ${e.issues[0].path.join(" ")}.` };
  return { ok: false, error: "Couldn't save. Try again." };
}

/** Saves one log, new or changed. Only after the owner presses Save. */
export async function saveHouseholdEntry(
  input: EntryInput & { id?: string },
): Promise<Result> {
  try {
    const v = entrySchema.parse(input);
    if (v.date > todayIST())
      return { ok: false, error: "Pick today or an earlier day." };
    const { supabase, userId } = await session();
    // A home card spend not typed yet: saving it makes its own row.
    if (input.id?.startsWith("card:")) {
      const txn = await homeCardSpend(supabase, userId, input.id.slice(5));
      const res = await supabase
        .from("household_entries")
        .insert({ user_id: userId, ...row(v), card_txn_id: txn });
      if (res.error) throw new Error(res.error.message);
      return done();
    }
    const res = input.id
      ? await supabase
          .from("household_entries")
          .update(row(v))
          .eq("id", z.string().uuid().parse(input.id))
          .eq("user_id", userId)
          .neq("kind", "opening")
      : await supabase
          .from("household_entries")
          .insert({ user_id: userId, ...row(v) });
    if (res.error) throw new Error(res.error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Saves the drafts from Quick add the owner kept, in one go. */
export async function saveHouseholdEntries(
  inputs: EntryInput[],
): Promise<Result> {
  try {
    const vs = z.array(entrySchema).min(1).max(20).parse(inputs);
    if (vs.some((v) => v.date > todayIST()))
      return { ok: false, error: "Pick today or an earlier day." };
    const { supabase, userId } = await session();
    const res = await supabase
      .from("household_entries")
      .insert(vs.map((v) => ({ user_id: userId, ...row(v) })));
    if (res.error) throw new Error(res.error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Changes what was owed to Mom at the start (the opening amount). */
export async function saveOpening(id: string, amount: number): Promise<Result> {
  try {
    const a = z.number().int().min(1).max(1e8).parse(amount);
    const { supabase, userId } = await session();
    const res = await supabase
      .from("household_entries")
      .update({ amount: a })
      .eq("id", z.string().uuid().parse(id))
      .eq("user_id", userId)
      .eq("kind", "opening");
    if (res.error) throw new Error(res.error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Removes a log. Tap twice on the sheet. */
export async function deleteHouseholdEntry(id: string): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    // A home card spend that isn't a home spend: kept as removed, so it
    // doesn't come back on the next load.
    if (id.startsWith("card:")) {
      const txn = await homeCardSpend(supabase, userId, id.slice(5));
      const t = await supabase
        .from("card_transactions")
        .select("amount,happened_at")
        .eq("id", txn)
        .single();
      if (t.error) throw new Error(t.error.message);
      const res = await supabase.from("household_entries").insert({
        user_id: userId,
        kind: "spent",
        amount: t.data.amount,
        on_date: t.data.happened_at.slice(0, 10),
        counts: false,
        card_txn_id: txn,
        ignored: true,
      });
      if (res.error) throw new Error(res.error.message);
      return done();
    }
    const entryId = z.string().uuid().parse(id);
    const own = await supabase
      .from("household_entries")
      .select("card_txn_id")
      .eq("id", entryId)
      .eq("user_id", userId)
      .single();
    if (own.error) throw new Error(own.error.message);
    const res = own.data.card_txn_id
      ? await supabase
          .from("household_entries")
          .update({ ignored: true })
          .eq("id", entryId)
          .eq("user_id", userId)
      : await supabase
          .from("household_entries")
          .delete()
          .eq("id", entryId)
          .eq("user_id", userId);
    if (res.error) throw new Error(res.error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/**
 * Quick add: AI reads what the owner typed and returns draft logs to check.
 * Nothing is saved here. The typed text goes to AI (owner's exception for
 * this feature, DECISIONS 24 Dec 2026), with numbers like phone and card
 * numbers and emails masked first.
 */
export async function draftHouseholdEntries(
  text: string,
): Promise<{ ok: true; drafts: Draft[] } | { ok: false; error: string }> {
  const t = z.string().trim().min(3).max(1000).safeParse(text);
  if (!t.success) return { ok: false, error: "Type a little more first." };
  const settings = openRouterSettings();
  if (!settings) return { ok: false, error: "AI isn't set up yet." };
  const { supabase, userId } = await session();
  const { data: p } = await supabase
    .from("profiles")
    .select("ai_enabled")
    .eq("user_id", userId)
    .maybeSingle();
  if (!p?.ai_enabled)
    return { ok: false, error: "Turn on Ask in Settings to use Quick add." };
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const used = await supabase
    .from("ai_requests")
    .select("id", { count: "exact", head: true })
    .eq("feature", "household")
    .gte("created_at", since);
  if ((used.count ?? 0) >= settings.dailyLimit)
    return {
      ok: false,
      error: "That's enough for today. Log by hand instead.",
    };

  const types = householdTypes(await loadHousehold()).join(", ");
  const masked = maskPersonal(t.data);
  const reply = await sharedRouter(settings).answer(
    "household",
    [
      { role: "system", content: HOUSEHOLD_PROMPT },
      { role: "user", content: `Types: ${types}\nNote: ${masked}` },
    ],
    { userMayPay: await userMayPay(supabase, settings) },
  );
  await supabase.from("ai_requests").insert({
    user_id: userId,
    feature: "household",
    model: reply?.model ?? "none",
    tier: reply?.tier ?? "free",
    ok: Boolean(reply),
  });
  const drafts = reply ? parseDrafts(reply.text, masked) : [];
  if (drafts.length === 0)
    return {
      ok: false,
      error:
        "Couldn't read that. Write each thing with its amount, like Mixer 3200.",
    };
  return { ok: true, drafts };
}
