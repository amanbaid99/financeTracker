"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";
import { other, ownerShareFrom, type Draft, type Side } from "@/lib/splitter";
import { readDrafts } from "@/lib/splitter-ai";

// The Splitter (owner, 1 Jan 2027). Owner and member both use these; row
// level security and the database triggers decide what each may do.

type Result = { ok: true; id?: string } | { ok: false; error: string };

function done(id?: string): Result {
  revalidatePath("/split");
  revalidatePath("/shared");
  revalidatePath("/s/[token]", "page");
  revalidatePath("/cards");
  return { ok: true, id };
}

const fail = (e: unknown, fallback: string): Result => {
  if (e instanceof z.ZodError)
    return { ok: false, error: `Check the form: ${e.issues[0].message}` };
  if (e instanceof Error && e.message.startsWith("!"))
    return { ok: false, error: e.message.slice(1) };
  return { ok: false, error: fallback };
};

/** Which side the signed-in person is on for this ledger. */
async function sideFor(
  personId: string,
): Promise<{ side: Side; ownerId: string }> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("split_people")
    .select("user_id")
    .eq("id", personId)
    .maybeSingle();
  if (!data) throw new Error("!That ledger isn't there any more.");
  return {
    side: data.user_id === user.id ? "owner" : "member",
    ownerId: data.user_id,
  };
}

const personSchema = z.object({
  id: z.string().uuid().nullable(),
  name: z.string().trim().min(1, "add a name").max(40),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .refine(
      (v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
      "that email doesn't look right",
    ),
});

/** Add or change a person. An email gives them a Splitter-only login. */
export async function savePerson(
  input: z.input<typeof personSchema>,
): Promise<Result> {
  try {
    const v = personSchema.parse(input);
    const { supabase, user } = await requireUser();
    const row = { name: v.name, member_email: v.email || null };
    const res = v.id
      ? await supabase
          .from("split_people")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", user.id)
          .select("id")
          .single()
      : await supabase.from("split_people").insert(row).select("id").single();
    if (res.error) {
      if (res.error.code === "23505")
        throw new Error(
          res.error.message.includes("member_email")
            ? "!That email already has a Splitter login."
            : "!You already have someone with that name.",
        );
      if (res.error.message.includes("Only admins"))
        throw new Error("!Only an admin can give someone a login.");
      if (res.error.message.includes("your own email"))
        throw new Error("!That's your own email.");
      throw new Error(res.error.message);
    }
    return done(res.data.id);
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

/** Remove a person and their whole ledger. */
export async function deletePerson(id: string): Promise<Result> {
  try {
    const v = z.string().uuid().parse(id);
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("split_people")
      .delete()
      .eq("id", v)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e, "Could not remove them. Try again.");
  }
}

const entrySchema = z
  .object({
    id: z.string().uuid().nullable(),
    personId: z.string().uuid(),
    kind: z.enum(["expense", "settle"]),
    note: z.string().trim().max(80),
    amount: z.number().int().min(1, "add an amount").max(100_000_000),
    /** From the signed-in person's side. */
    paidBy: z.enum(["me", "them"]),
    mode: z.enum(["half", "all_mine", "all_theirs", "custom"]),
    myShare: z.number().int().min(0).nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick a date"),
    spend: z
      .object({ source: z.enum(["card", "bank"]), id: z.string().uuid() })
      .nullable(),
  })
  .refine((v) => v.date <= todayIST(), {
    message: "the date can't be in the future",
  });

export type EntryInput = z.input<typeof entrySchema>;

/** Add or change an entry. */
export async function saveEntry(input: EntryInput): Promise<Result> {
  try {
    const v = entrySchema.parse(input);
    const { supabase } = await requireUser();
    const { side } = await sideFor(v.personId);
    const paidBy: Side = v.paidBy === "me" ? side : other(side);
    const ownerShare =
      v.kind === "settle"
        ? null
        : ownerShareFrom(v.amount, v.mode, side, v.myShare);
    if (v.kind === "expense" && ownerShare === null)
      throw new Error("!Your share can't be more than the amount.");
    // A tagged spend is the owner's card or UPI spend, so the owner paid.
    if (v.spend && (side !== "owner" || paidBy !== "owner"))
      throw new Error("!Only your own spends can be tagged.");
    const row = {
      person_id: v.personId,
      kind: v.kind,
      note: v.note || (v.kind === "settle" ? "Settled up" : "Expense"),
      amount: v.amount,
      paid_by: paidBy,
      owner_share: ownerShare,
      on_date: v.date,
      spend_source: v.spend?.source ?? null,
      spend_id: v.spend?.id ?? null,
    };
    const res = v.id
      ? await supabase
          .from("split_entries")
          .update(row)
          .eq("id", v.id)
          .select("id")
          .single()
      : await supabase.from("split_entries").insert(row).select("id").single();
    if (res.error) {
      if (res.error.code === "23505")
        throw new Error("!That spend is already in the Splitter.");
      throw new Error(res.error.message);
    }
    return done(res.data.id);
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

export async function deleteEntry(id: string): Promise<Result> {
  try {
    const v = z.string().uuid().parse(id);
    const { supabase } = await requireUser();
    const { error, count } = await supabase
      .from("split_entries")
      .delete({ count: "exact" })
      .eq("id", v);
    if (error) throw new Error(error.message);
    if (!count) throw new Error("!That entry isn't there any more.");
    return done();
  } catch (e) {
    return fail(e, "Could not remove it. Try again.");
  }
}

/**
 * Add your own spends to a ledger (owner, 2 Jan 2027: pick from the latest
 * spends). You paid each; `split` says whose it was: half each (your half
 * has the odd rupee) or all theirs. One already in a ledger is skipped.
 */
export async function addSpendsToSplitter(input: {
  personId: string;
  split: "half" | "all_theirs";
  spends: { source: "card" | "bank"; id: string }[];
}): Promise<Result & { added?: number }> {
  try {
    const v = z
      .object({
        personId: z.string().uuid(),
        split: z.enum(["half", "all_theirs"]),
        spends: z
          .array(
            z.object({
              source: z.enum(["card", "bank"]),
              id: z.string().uuid(),
            }),
          )
          .min(1, "Pick at least one spend.")
          .max(50),
      })
      .parse(input);
    const { supabase, user } = await requireUser();
    const ids = (src: "card" | "bank") =>
      v.spends.filter((s) => s.source === src).map((s) => s.id);
    const [card, bank, taken] = await Promise.all([
      ids("card").length
        ? supabase
            .from("card_transactions")
            .select("id,amount,merchant,happened_at")
            .eq("user_id", user.id)
            .in("id", ids("card"))
        : Promise.resolve({ data: [], error: null }),
      ids("bank").length
        ? supabase
            .from("bank_transactions")
            .select("id,amount,party,happened_at")
            .eq("user_id", user.id)
            .in("id", ids("bank"))
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("split_entries")
        .select("spend_source,spend_id")
        .eq("user_id", user.id)
        .in(
          "spend_id",
          v.spends.map((s) => s.id),
        ),
    ]);
    if (card.error || bank.error || taken.error)
      throw new Error((card.error ?? bank.error ?? taken.error)!.message);
    const inLedger = new Set(
      (taken.data ?? []).map((t) => `${t.spend_source}:${t.spend_id}`),
    );
    const found = [
      ...(card.data ?? []).map((r) => ({
        source: "card" as const,
        id: r.id,
        amount: r.amount,
        name: r.merchant?.trim() || "Card spend",
        at: r.happened_at,
      })),
      ...(bank.data ?? []).map((r) => ({
        source: "bank" as const,
        id: r.id,
        amount: r.amount,
        name: r.party?.trim() || "UPI",
        at: r.happened_at,
      })),
    ].filter((s) => !inLedger.has(`${s.source}:${s.id}`));
    let added = 0;
    for (const s of found) {
      const saved = await saveEntry({
        id: null,
        personId: v.personId,
        kind: "expense",
        note: s.name.slice(0, 80),
        amount: s.amount,
        paidBy: "me",
        mode: "custom",
        myShare: v.split === "half" ? Math.ceil(s.amount / 2) : 0,
        date: todayIST(new Date(s.at)),
        spend: { source: s.source, id: s.id },
      });
      if (!saved.ok) return { ...saved, added };
      added += 1;
    }
    revalidatePath("/split/spends");
    return { ok: true, added };
  } catch (e) {
    return fail(e, "Could not add them. Try again.");
  }
}

/**
 * Read typed text into entries for review. Nothing is saved: the person
 * checks the drafts and presses Save.
 */
export async function readSplitText(
  personId: string,
  text: string,
): Promise<{ ok: true; drafts: Draft[] } | { ok: false; error: string }> {
  try {
    const v = z
      .object({
        personId: z.string().uuid(),
        text: z.string().trim().min(3, "type what happened").max(600),
      })
      .parse({ personId, text });
    await sideFor(v.personId);
    return await readDrafts(v.text);
  } catch (e) {
    const r = fail(e, "Couldn't read that. Try again, or use the form.");
    return r.ok ? { ok: false, error: "Couldn't read that." } : r;
  }
}

/**
 * Make (or make a new) share link for a person (owner, 1 Jan 2027): it
 * opens their ledger without a login. A new link ends the old one.
 */
export async function makeShareLink(personId: string): Promise<Result> {
  try {
    const v = z.string().uuid().parse(personId);
    const { supabase, user } = await requireUser();
    const token = randomBytes(24).toString("base64url");
    const { error } = await supabase
      .from("split_people")
      .update({ share_token: token })
      .eq("id", v)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e, "Could not make a link. Try again.");
  }
}

/** Turn a person's share link off: it stops working straight away. */
export async function stopShareLink(personId: string): Promise<Result> {
  try {
    const v = z.string().uuid().parse(personId);
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("split_people")
      .update({ share_token: null })
      .eq("id", v)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e, "Could not turn the link off. Try again.");
  }
}
