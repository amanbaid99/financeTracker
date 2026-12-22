"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";

type Result = { ok: true; id?: string } | { ok: false; error: string };

const failed = (error = "Could not save. Try again."): Result => ({
  ok: false,
  error,
});
const gone = "That note is gone. Reload and try again.";
const idSchema = z.string().uuid();

const itemSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Write what you want.")
    .max(200, "Keep it under 200 letters."),
  kind: z.enum(["want", "worry"]),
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

/** Handled, made into a goal, or back to open. */
export async function setMindStatus(input: {
  id: unknown;
  status: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  const status = z.enum(["open", "handled", "goal"]).safeParse(input.status);
  if (!id.success || !status.success) return failed(gone);
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("mind_items")
    .update({ status: status.data, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error) return failed();
  if (!data?.length) return failed(gone);
  revalidatePath("/goals");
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
