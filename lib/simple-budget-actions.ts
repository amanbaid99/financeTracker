"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "./data";
import { checkSimpleBudget } from "./simple-budget-check";

/** Saves the whole budget. Called from a sheet's Save button. */
export async function saveSimpleBudget(input: unknown) {
  const checked = await checkSimpleBudget(input);
  if (!checked.ok) return checked;
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("budget_ratio_plans").upsert({
    user_id: user.id,
    plan: checked.sheet,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false as const, error: "Could not save. Try again." };
  // Emergency targets and other pages read fixed costs from the budget.
  revalidatePath("/", "layout");
  return { ok: true as const };
}
