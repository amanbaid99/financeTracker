"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";
import type { Json } from "./supabase/database.types";
import { checkSimpleBudget } from "./simple-budget-check";

type Result = { ok: true; id?: string } | { ok: false; error: string };

const nameSchema = z
  .string()
  .trim()
  .min(1, "Give the idea a name.")
  .max(40, "Keep the name under 40 letters.");
const idSchema = z.string().uuid();
const failed = (error = "Could not save. Try again."): Result => ({
  ok: false,
  error,
});

/** A new idea, starting as a copy of the budget you pass in. */
export async function createBudgetIdea(input: {
  name: unknown;
  budget: unknown;
}): Promise<Result> {
  const name = nameSchema.safeParse(input.name);
  if (!name.success) return failed(name.error.issues[0]?.message);
  const checked = await checkSimpleBudget(input.budget);
  if (!checked.ok) return checked;
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("budget_ideas")
    .insert({
      user_id: user.id,
      name: name.data,
      budget: checked.budget as unknown as Json,
    })
    .select("id")
    .single();
  if (error || !data) return failed();
  revalidatePath("/goals/budget");
  return { ok: true, id: data.id };
}

/** Saves a change made while looking at an idea. The budget isn't touched. */
export async function saveBudgetIdea(input: {
  id: unknown;
  budget: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  if (!id.success) return failed("That idea is gone. Reload and try again.");
  const checked = await checkSimpleBudget(input.budget);
  if (!checked.ok) return checked;
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("budget_ideas")
    .update({
      budget: checked.budget as unknown as Json,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error) return failed();
  if (!data?.length) return failed("That idea is gone. Reload and try again.");
  revalidatePath("/goals/budget");
  return { ok: true };
}

export async function renameBudgetIdea(input: {
  id: unknown;
  name: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  const name = nameSchema.safeParse(input.name);
  if (!id.success) return failed("That idea is gone. Reload and try again.");
  if (!name.success) return failed(name.error.issues[0]?.message);
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("budget_ideas")
    .update({ name: name.data, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (error) return failed();
  revalidatePath("/goals/budget");
  return { ok: true };
}

export async function deleteBudgetIdea(input: {
  id: unknown;
}): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  if (!id.success) return failed("That idea is gone. Reload and try again.");
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("budget_ideas")
    .delete()
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (error) return failed("Could not delete. Try again.");
  revalidatePath("/goals/budget");
  return { ok: true };
}

/**
 * Makes an idea your budget: its salary, costs and Save and invest replace
 * the budget's. The idea stays, so you can keep playing with it.
 */
export async function adoptBudgetIdea(input: { id: unknown }): Promise<Result> {
  const id = idSchema.safeParse(input.id);
  if (!id.success) return failed("That idea is gone. Reload and try again.");
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("budget_ideas")
    .select("budget")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return failed();
  if (!data) return failed("That idea is gone. Reload and try again.");
  const checked = await checkSimpleBudget(data.budget);
  if (!checked.ok) return checked;
  const saved = await supabase.from("budget_ratio_plans").upsert({
    user_id: user.id,
    plan: checked.sheet,
    updated_at: new Date().toISOString(),
  });
  if (saved.error) return failed();
  // Emergency targets and other pages read fixed costs from the budget.
  revalidatePath("/", "layout");
  return { ok: true };
}
