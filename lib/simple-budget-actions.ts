"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadBudgetSheet } from "./budget-ratio-data";
import { itemsToPins } from "./budget-goals";
import { loadBudget, loadGoals, requireUser } from "./data";
import { ON_GOAL } from "./save-split";
import { emisAsLines, readSimpleBudget, settle } from "./simple-budget";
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

const goalBudgetSchema = z.object({
  goalId: z.string().uuid(),
  /** Null: let the app set this goal again. */
  leaves: z
    .array(
      z.object({
        holdingId: z.string().uuid().nullable(),
        name: z.string().trim().min(1).max(200),
        amount: z.number().int().min(0).max(1e9),
      }),
    )
    .max(30)
    .nullable(),
});

/**
 * Sets what Budget puts on one goal a month, from the Goals page (owner, 28
 * Dec 2026). Reads the saved budget here so nothing else in it changes, then
 * saves it like Budget's own goal sheet does.
 */
export async function saveGoalBudget(input: unknown) {
  const parsed = goalBudgetSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Check the amounts." };
  const { goalId, leaves } = parsed.data;
  const { recordIncome, loanEmis } = await loadBudget();
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  if (sheet.error || !sheet.plan)
    return {
      ok: false as const,
      error: sheet.error ?? "Add your salary on Budget first.",
    };
  const budget = settle(
    itemsToPins(
      emisAsLines(readSimpleBudget(sheet.plan), loanEmis),
      (await loadGoals()).goals,
    ),
  );
  if (budget.salary <= 0)
    return { ok: false as const, error: "Add your salary on Budget first." };
  const kept = budget.lines.filter(
    (l) => (l.holdingId || l.wholeGoal) && l.goalId !== goalId,
  );
  const mine = (leaves ?? []).map((l) => ({
    id: `pin-${goalId}-${l.holdingId ?? ON_GOAL}`,
    name: l.name.slice(0, 60),
    amount: l.amount,
    goalId,
    holdingId: l.holdingId,
    ...(l.holdingId ? {} : { wholeGoal: true }),
  }));
  return saveSimpleBudget(settle({ ...budget, lines: [...kept, ...mine] }));
}
