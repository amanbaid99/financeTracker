import "server-only";
import { cache } from "react";
import { budgetSheetSchema } from "@/lib/budget-sheet";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";
import { salaryMonthState, type SalaryMonthState } from "@/lib/salary-month";
import { readSimpleBudget, settle } from "@/lib/simple-budget";

/** Salary month on Status: offer to start it, or Undo for a day. */
export const loadSalaryMonth = cache(async (): Promise<SalaryMonthState> => {
  const { supabase, user } = await requireUser();
  const [plan, settings, credits, batches] = await Promise.all([
    supabase
      .from("budget_ratio_plans")
      .select("plan")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("settings")
      .select("salary_from,salary_skip")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("bank_transactions")
      .select("amount,party,happened_at")
      .eq("user_id", user.id)
      .eq("kind", "credit")
      .gte("happened_at", new Date(Date.now() - 12 * 864e5).toISOString()),
    supabase
      .from("runway_items")
      .select("batch,created_at,amount")
      .eq("user_id", user.id)
      .not("batch", "is", null)
      .gte("created_at", new Date(Date.now() - 45 * 864e5).toISOString()),
  ]);
  // Until the salary month migration reaches the hosted database.
  if (settings.error || batches.error || plan.error || credits.error)
    return { kind: "none" };
  return salaryMonthState({
    budget: settle(
      readSimpleBudget(
        budgetSheetSchema.safeParse(plan.data?.plan).data ?? null,
      ),
    ),
    credits: credits.data,
    salaryFrom: settings.data?.salary_from ?? null,
    skipped: settings.data?.salary_skip ?? null,
    batches: batches.data.map((b) => ({
      batch: b.batch!,
      created_at: b.created_at,
      amount: b.amount,
    })),
    today: todayIST(),
    nowIso: new Date().toISOString(),
  });
});
