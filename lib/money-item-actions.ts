"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";

// Items typed on the Cards page: money owed to you (Credit) and other things
// to pay (Debit). Stored in runway_items, which has the same two kinds.

type Result = { ok: true; id?: string } | { ok: false; error: string };

const itemSchema = z.object({
  id: z.string().uuid().nullable(),
  kind: z.enum(["owed_to_me", "to_pay"]),
  label: z.string().trim().min(1, "add a name").max(60),
  amount: z.number().int().min(1, "add an amount").max(100_000_000),
  due: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
});

function fail(e: unknown): Result {
  if (e instanceof z.ZodError)
    return { ok: false, error: `Check the form: ${e.issues[0].message}` };
  return { ok: false, error: "Could not save. Try again." };
}

export async function saveMoneyItem(
  input: z.input<typeof itemSchema>,
): Promise<Result> {
  try {
    const v = itemSchema.parse(input);
    const { supabase, user } = await requireUser();
    const row = { kind: v.kind, label: v.label, amount: v.amount, due: v.due };
    const { data, error } = v.id
      ? await supabase
          .from("runway_items")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", user.id)
          .select("id")
          .single()
      : await supabase
          .from("runway_items")
          .insert({ ...row, user_id: user.id })
          .select("id")
          .single();
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true, id: data.id };
  } catch (e) {
    return fail(e);
  }
}

/** Paid or received: it leaves the page. Undo brings it back. */
export async function setMoneyItemDone(input: {
  id: string;
  done: boolean;
}): Promise<Result> {
  try {
    const v = z
      .object({ id: z.string().uuid(), done: z.boolean() })
      .parse(input);
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("runway_items")
      .update({ done: v.done })
      .eq("id", v.id)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteMoneyItem(id: string): Promise<Result> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("runway_items")
      .delete()
      .eq("id", z.string().uuid().parse(id))
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Make money coming back follow a loan (owner, 28 Dec 2026), or stop it
 * (`loanId` null). Linked, it equals what's left on the loan: the database
 * keeps them in step, so payments logged on the loan lower it too.
 */
export async function linkMoneyItemToLoan(input: {
  itemId: string;
  loanId: string | null;
}): Promise<Result> {
  try {
    const v = z
      .object({
        itemId: z.string().uuid(),
        loanId: z.string().uuid().nullable(),
      })
      .parse(input);
    const { supabase, user } = await requireUser();
    const clear = await supabase
      .from("loans")
      .update({ credit_item_id: null })
      .eq("user_id", user.id)
      .eq("credit_item_id", v.itemId);
    if (clear.error) throw new Error(clear.error.message);
    if (v.loanId) {
      const { error } = await supabase
        .from("loans")
        .update({ credit_item_id: v.itemId })
        .eq("id", v.loanId)
        .eq("user_id", user.id)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Pay yourself back (owner, 28 Dec 2026): money you took from your own
 * savings, kept as money coming back, gets a loan on Goals under What you
 * owe, linked to it. No EMI, out of Overall (the money coming back is the
 * part that counts) and out of net worth. Payments logged there lower both.
 */
export async function addSelfLoan(input: {
  itemId: string;
  name: string;
  amount: number;
}): Promise<Result> {
  try {
    const v = z
      .object({
        itemId: z.string().uuid(),
        name: z.string().trim().min(1).max(60),
        amount: z.number().int().min(1).max(100_000_000),
      })
      .parse(input);
    const { supabase, user } = await requireUser();
    const today = todayIST();
    // Unlink any loan it followed before.
    const clear = await supabase
      .from("loans")
      .update({ credit_item_id: null })
      .eq("user_id", user.id)
      .eq("credit_item_id", v.itemId);
    if (clear.error) throw new Error(clear.error.message);
    const { error } = await supabase.from("loans").insert({
      user_id: user.id,
      name: v.name,
      type: "other",
      principal: v.amount,
      rate: 0,
      outstanding: v.amount,
      outstanding_as_of: today,
      balance_confirmed_on: today,
      in_overall: false,
      credit_item_id: v.itemId,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
