import { rowAmount, type BudgetSheet } from "./budget-sheet";

/**
 * Fixed costs a month (Essentials, EMIs included) from a saved budget, for the
 * emergency fund's pace. Personal spending and Save & invest aren't fixed.
 * 0 when there's no saved budget.
 */
export function budgetEssentials(
  plan: BudgetSheet | null,
  saved = true,
): number {
  if (!saved || !plan) return 0;
  return plan.rows
    .filter((r) => !["personal", "savings", "investing"].includes(r.category))
    .reduce((sum, row) => sum + rowAmount(row, plan.salary), 0);
}
