"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";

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
