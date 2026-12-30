import "server-only";
import { cache } from "react";
import { itemsToPins } from "./budget-goals";
import { loadBudget, loadGoals, requireUser } from "./data";
import { emisAsLines, readSimpleBudget, settle } from "./simple-budget";
import { readBudgetSheet, type SheetLoan } from "./budget-sheet";

export const loadBudgetSheet = cache(
  async (salary: number, loans: SheetLoan[]) => {
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("budget_ratio_plans")
      .select("plan")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error)
      return {
        plan: null,
        saved: false,
        error:
          "Your saved budget could not be loaded. Reload before making changes.",
      };
    const plan = readBudgetSheet(data?.plan ?? null, salary, loans);
    const saved = !!data?.plan;
    return plan
      ? { plan, saved, error: null }
      : {
          plan: null,
          saved,
          error:
            "Your saved budget needs checking. Reload or contact support before making changes.",
        };
  },
);

/**
 * The saved budget as Budget, Goals and Spending use it, read one way
 * everywhere: EMIs as lines, amounts set on holdings moved to their goal,
 * Save and invest as the rest. `saved` is false before the first save (the
 * budget is then the empty one), `error` when it can't be read.
 */
export const loadSimpleBudget = cache(async () => {
  const { recordIncome, loanEmis } = await loadBudget();
  const [sheet, { goals }] = await Promise.all([
    loadBudgetSheet(recordIncome, loanEmis),
    loadGoals(),
  ]);
  return {
    budget: settle(
      itemsToPins(emisAsLines(readSimpleBudget(sheet.plan), loanEmis), goals),
    ),
    loanEmis,
    saved: !!sheet.plan,
    error: sheet.error,
  };
});
