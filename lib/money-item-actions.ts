"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { budgetSheetSchema } from "@/lib/budget-sheet";
import { requireUser } from "@/lib/data";
import { batchFor, fixedCosts, monthName } from "@/lib/payday";

// Items typed on the Cards page: money owed to you (Credit) and other things
// to pay (Debit). Stored in runway_items, which has the same two kinds.

type Result = { ok: true } | { ok: false; error: string };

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
    const { error } = v.id
      ? await supabase
          .from("runway_items")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", user.id)
      : await supabase
          .from("runway_items")
          .insert({ ...row, user_id: user.id });
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true };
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
 * Payday: adds the month's fixed costs from Budget to To pay, all tagged
 * with one batch. The server works out the lines itself; a month already
 * added is refused.
 */
export async function addFixedCosts(month: string): Promise<Result> {
  try {
    const m = z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .parse(month);
    const { supabase, user } = await requireUser();
    const batch = batchFor(m);
    const [plan, existing] = await Promise.all([
      supabase
        .from("budget_ratio_plans")
        .select("plan")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("runway_items")
        .select("id")
        .eq("user_id", user.id)
        .eq("batch", batch)
        .limit(1),
    ]);
    if (plan.error || existing.error) throw new Error("load");
    if (existing.data.length > 0)
      return { ok: false, error: `${monthName(m)} is already added.` };
    const costs = fixedCosts(
      budgetSheetSchema.safeParse(plan.data?.plan).data ?? null,
    );
    if (costs.length === 0)
      return { ok: false, error: "Add fixed costs in Budget first." };
    const { error } = await supabase.from("runway_items").insert(
      costs.map((c) => ({
        user_id: user.id,
        kind: "to_pay",
        label: c.label,
        amount: c.amount,
        due: null,
        batch,
      })),
    );
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Undo a payday: removes every To pay item it added, paid or not. */
export async function undoFixedCosts(month: string): Promise<Result> {
  try {
    const m = z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .parse(month);
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("runway_items")
      .delete()
      .eq("user_id", user.id)
      .eq("batch", batchFor(m));
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
