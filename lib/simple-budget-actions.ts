"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { budgetSheetSchema } from "./budget-sheet";
import { requireUser } from "./data";
import { toSheet } from "./simple-budget";

const inputSchema = z.object({
  salary: z.number().int().min(1, "Enter your monthly salary.").max(1e9),
  fixed: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1, "Name each cost.").max(80),
        amount: z.number().int().min(0).max(1e9),
      }),
    )
    .max(50),
  save: z.number().int().min(0).max(1e9),
  lines: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1, "Name each line.").max(60),
        amount: z.number().int().min(0).max(1e9),
        goalId: z.string().uuid().nullable(),
      }),
    )
    .max(30),
  fundIds: z.array(z.string().uuid()).max(50),
  emiOverrides: z.record(z.string().uuid(), z.number().int().min(0).max(1e9)),
});

/** Saves the whole budget. Called from a sheet's Save button. */
export async function saveSimpleBudget(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Check the amounts.",
    };
  const sheet = budgetSheetSchema.safeParse(toSheet(parsed.data));
  if (!sheet.success)
    return {
      ok: false as const,
      error: sheet.error.issues[0]?.message ?? "Check the amounts.",
    };
  const { supabase, user } = await requireUser();
  const goalIds = [
    ...new Set(parsed.data.lines.flatMap((l) => (l.goalId ? [l.goalId] : []))),
  ];
  const fundIds = [...new Set(parsed.data.fundIds)];
  const loanIds = Object.keys(parsed.data.emiOverrides);
  const [goals, funds, loans] = await Promise.all([
    goalIds.length
      ? supabase
          .from("goals")
          .select("id")
          .eq("user_id", user.id)
          .in("id", goalIds)
      : Promise.resolve({ data: [], error: null }),
    fundIds.length
      ? supabase
          .from("holdings")
          .select("id")
          .eq("user_id", user.id)
          .in("id", fundIds)
      : Promise.resolve({ data: [], error: null }),
    loanIds.length
      ? supabase
          .from("loans")
          .select("id")
          .eq("user_id", user.id)
          .in("id", loanIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (
    goals.error ||
    funds.error ||
    loans.error ||
    goals.data?.length !== goalIds.length ||
    funds.data?.length !== fundIds.length ||
    loans.data?.length !== loanIds.length
  )
    return {
      ok: false as const,
      error: "A goal, fund or loan has changed. Reload and try again.",
    };
  const { error } = await supabase.from("budget_ratio_plans").upsert({
    user_id: user.id,
    plan: sheet.data,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false as const, error: "Could not save. Try again." };
  // Emergency targets and other pages read fixed costs from the budget.
  revalidatePath("/", "layout");
  return { ok: true as const };
}
