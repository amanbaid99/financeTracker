import "server-only";
import { loadBudgetSheet } from "./budget-ratio-data";
import { monthRange } from "./card-cashback";
import { loadBudget, requireUser } from "./data";
import {
  budgetView,
  emisAsLines,
  readSimpleBudget,
  settle,
} from "./simple-budget";

/**
 * For Safe to spend on Status: Personal a month from your Budget (null with
 * no Budget yet), and card spends from alert emails this calendar month (IST).
 */
export async function loadSpendInputs(
  month: string,
): Promise<{ personal: number | null; spent: number }> {
  const { supabase, user } = await requireUser();
  const { first, next } = monthRange(month);
  const istStart = (day: string) => `${day}T00:00:00+05:30`;
  const [{ loanEmis, recordIncome }, spends] = await Promise.all([
    loadBudget(),
    supabase
      .from("card_transactions")
      .select("amount")
      .eq("user_id", user.id)
      .eq("kind", "spend")
      .gte("happened_at", istStart(first))
      .lt("happened_at", istStart(next)),
  ]);
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  const real = sheet.plan
    ? settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis))
    : null;
  return {
    personal: real && real.salary > 0 ? budgetView(real).personal : null,
    spent: (spends.data ?? []).reduce((s, t) => s + t.amount, 0),
  };
}
