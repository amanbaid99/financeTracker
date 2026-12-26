"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";
import { WANT_CATEGORIES } from "./mind";

type Result = { ok: true; id?: string } | { ok: false; error: string };

const failed = (error = "Could not save. Try again."): Result => ({
  ok: false,
  error,
});
const gone = "That note is gone. Reload and try again.";
const idSchema = z.string().uuid();

const itemSchema = z.object({
  really: z.boolean().optional(),
  text: z
    .string()
    .trim()
    .min(1, "Write what you want.")
    .max(200, "Keep it under 200 letters."),
  kind: z.enum(["want", "worry"]),
  category: z
    .enum(WANT_CATEGORIES.map((c) => c.id) as [string, ...string[]], {
      message: "Pick what kind of thing it is.",
    })
    .default("other"),
  price: z.number().int().positive().max(1_000_000_000).nullable(),
  fix: z
    .string()
    .trim()
    .max(300, "Keep it under 300 letters.")
    .nullable()
    .transform((s) => (s ? s : null)),
});

/** Price only means something for a want, the fix only for a worry. */
function clean(input: unknown) {
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return null;
  const v = parsed.data;
  return {
    ok: true as const,
    row: {
      text: v.text,
      kind: v.kind,
      category: v.category,
      ...(v.really === undefined ? {} : { really: v.really }),
      price: v.kind === "want" ? v.price : null,
      fix: v.kind === "worry" ? v.fix : null,
    },
  };
}

function firstError(input: unknown) {
  const parsed = itemSchema.safeParse(input);
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

export async function addMindItem(input: unknown): Promise<Result> {
  const c = clean(input);
  if (!c) return failed(firstError(input));
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("mind_items")
    .insert({ user_id: user.id, ...c.row })
    .select("id")
    .single();
  if (error || !data) return failed();
  revalidatePath("/goals");
  revalidatePath("/wishlist");
  return { ok: true, id: data.id };
}

export async function saveMindItem(input: {
  id: unknown;
  item: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  if (!id.success) return failed(gone);
  const c = clean(input.item);
  if (!c) return failed(firstError(input.item));
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("mind_items")
    .update({ ...c.row, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error) return failed();
  if (!data?.length) return failed(gone);
  revalidatePath("/goals");
  revalidatePath("/wishlist");
  return { ok: true };
}

/**
 * Bought (handled), made into a goal, skipped, or back to open. Leaving the
 * list stamps done_at (how long you waited counts in the advice); putting
 * it back clears that and any worth answer. A bought want can carry its
 * worth answer in the same save.
 */
export async function setMindStatus(input: {
  id: unknown;
  status: unknown;
  worth?: unknown;
  /** A bought want: this month's Personal or the Wishlist pot. */
  paidFrom?: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  const status = z
    .enum(["open", "handled", "goal", "skipped"])
    .safeParse(input.status);
  const worth = z.boolean().nullable().optional().safeParse(input.worth);
  const paidFrom = z
    .enum(["month", "pot"])
    .optional()
    .safeParse(input.paidFrom);
  if (!id.success || !status.success || !worth.success || !paidFrom.success)
    return failed(gone);
  const now = new Date().toISOString();
  const open = status.data === "open";
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("mind_items")
    .update({
      status: status.data,
      done_at: open ? null : now,
      worth: status.data === "handled" ? (worth.data ?? null) : null,
      paid_from: status.data === "handled" ? (paidFrom.data ?? null) : null,
      updated_at: now,
    })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error) return failed();
  if (!data?.length) return failed(gone);
  revalidatePath("/goals");
  revalidatePath("/wishlist");
  return { ok: true };
}

/** Answer (or change) "Was it worth it?" for a want you bought. */
export async function setMindWorth(input: {
  id: unknown;
  worth: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  const worth = z.boolean().nullable().safeParse(input.worth);
  if (!id.success || !worth.success) return failed(gone);
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("mind_items")
    .update({ worth: worth.data, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .eq("status", "handled")
    .select("id");
  if (error) return failed();
  if (!data?.length) return failed(gone);
  revalidatePath("/wishlist");
  return { ok: true };
}

export async function deleteMindItem(input: { id: unknown }): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  if (!id.success) return failed(gone);
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("mind_items")
    .delete()
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (error) return failed("Could not delete. Try again.");
  revalidatePath("/goals");
  revalidatePath("/wishlist");
  return { ok: true };
}

/**
 * Add an archived, bought or goal want again (owner, 26 Dec 2026): it goes
 * back on the list, counted once more, so a want that keeps coming back
 * rises in the plan. Its first date stays, so it isn't cooling off again.
 */
export async function addMindItemAgain(input: {
  id: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  if (!id.success) return failed(gone);
  const { supabase, user } = await requireUser();
  const { data: row, error: readError } = await supabase
    .from("mind_items")
    .select("times_added")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) return failed();
  if (!row) return failed(gone);
  const { error } = await supabase
    .from("mind_items")
    .update({
      status: "open",
      done_at: null,
      worth: null,
      paid_from: null,
      times_added: (row.times_added ?? 1) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (error) return failed();
  revalidatePath("/wishlist");
  return { ok: true };
}
