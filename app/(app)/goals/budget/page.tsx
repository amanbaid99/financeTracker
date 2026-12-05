import type { Metadata } from "next";
import { SimpleBudgetBoard } from "@/components/simple-budget";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import { loadBudget, loadGoals } from "@/lib/data";
import { holdingLabel } from "@/lib/holding-label";
import { readSimpleBudget } from "@/lib/simple-budget";

export const metadata: Metadata = { title: "Budget" };

/** The Budget tab: salary, fixed costs, EMIs, Save and invest, Personal. */
export default async function BudgetPage() {
  const [{ loanEmis, recordIncome }, g] = await Promise.all([
    loadBudget(),
    loadGoals(),
  ]);
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  return (
    <main className="page-wide space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Budget</h1>
      {sheet.error ? (
        <p
          role="alert"
          className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
        >
          {sheet.error}
        </p>
      ) : (
        <SimpleBudgetBoard
          budget={readSimpleBudget(sheet.plan)}
          emis={loanEmis}
          goals={g.goals
            .filter((x) => !x.completed && !x.loanState)
            .map((x) => ({ id: x.id, label: x.name }))}
          funds={g.investments
            .filter((i) => i.kind === "mutual_fund" && !i.noNewMoney)
            .map((i) => ({ id: i.id, label: holdingLabel(i) }))}
        />
      )}
    </main>
  );
}
