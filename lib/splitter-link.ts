"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todayIST } from "@/lib/dates";
import { ownerShareFrom, type Draft, type Side } from "@/lib/splitter";
import { readDrafts } from "@/lib/splitter-ai";
import { createClient } from "@/lib/supabase/server";

// Through a share link (owner, 1 Jan 2027): no login. The visitor is the
// person the link is for. Every call goes through a database function that
// checks the token, and only reaches that one ledger.

type Result = { ok: true; id?: string } | { ok: false; error: string };

const token = z.string().regex(/^[A-Za-z0-9_-]{32,64}$/);

function done(id?: string): Result {
  revalidatePath("/s/[token]", "page");
  revalidatePath("/split");
  revalidatePath("/cards");
  return { ok: true, id };
}

const fail = (e: unknown, fallback: string): Result => {
  if (e instanceof z.ZodError)
    return { ok: false, error: `Check the form: ${e.issues[0].message}` };
  const msg = (e as { message?: string })?.message ?? "";
  for (const known of [
    "This link is turned off",
    "The date can't be in the future",
    "That entry isn't there any more",
    "This one is linked to a card or UPI spend, so only its owner can change it",
  ])
    if (msg.includes(known)) return { ok: false, error: `${known}.` };
  if (msg.startsWith("!")) return { ok: false, error: msg.slice(1) };
  return { ok: false, error: fallback };
};

const entrySchema = z
  .object({
    id: z.string().uuid().nullable(),
    kind: z.enum(["expense", "settle"]),
    note: z.string().trim().max(80),
    amount: z.number().int().min(1, "add an amount").max(100_000_000),
    /** From the visitor's side: "me" is the person the link is for. */
    paidBy: z.enum(["me", "them"]),
    mode: z.enum(["half", "all_mine", "all_theirs", "custom"]),
    myShare: z.number().int().min(0).nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick a date"),
  })
  .refine((v) => v.date <= todayIST(), {
    message: "the date can't be in the future",
  });

export async function linkSaveEntry(
  t: string,
  input: z.input<typeof entrySchema>,
): Promise<Result> {
  try {
    const tk = token.parse(t);
    const v = entrySchema.parse(input);
    const side: Side = "member";
    const paidBy: Side = v.paidBy === "me" ? "member" : "owner";
    const ownerShare =
      v.kind === "settle"
        ? null
        : ownerShareFrom(v.amount, v.mode, side, v.myShare);
    if (v.kind === "expense" && ownerShare === null)
      throw new Error("!Your share can't be more than the amount.");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("split_link_save", {
      t: tk,
      p_id: v.id,
      p_kind: v.kind,
      p_note: v.note || (v.kind === "settle" ? "Settled up" : "Expense"),
      p_amount: v.amount,
      p_paid_by: paidBy,
      p_owner_share: ownerShare,
      p_on_date: v.date,
    });
    if (error) throw error;
    return done(data);
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

export async function linkDeleteEntry(t: string, id: string): Promise<Result> {
  try {
    const tk = token.parse(t);
    const v = z.string().uuid().parse(id);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("split_link_delete", {
      t: tk,
      p_id: v,
    });
    if (error) throw error;
    if (!data)
      throw new Error(
        "!That one can't be removed here: it's gone, or it's linked to a spend.",
      );
    return done();
  } catch (e) {
    return fail(e, "Could not remove it. Try again.");
  }
}

export async function linkReadText(
  t: string,
  text: string,
): Promise<{ ok: true; drafts: Draft[] } | { ok: false; error: string }> {
  try {
    const tk = token.parse(t);
    const v = z
      .string()
      .trim()
      .min(3, "type what happened")
      .max(600)
      .parse(text);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("split_link_read", { t: tk });
    if (error || !data) throw new Error("!This link is turned off.");
    return await readDrafts(v);
  } catch (e) {
    const r = fail(e, "Couldn't read that. Try again, or use the form.");
    return r.ok ? { ok: false, error: "Couldn't read that." } : r;
  }
}
