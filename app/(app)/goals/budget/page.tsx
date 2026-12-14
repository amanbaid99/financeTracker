import type { Metadata } from "next";
import { BudgetIdeas } from "@/components/budget-ideas";
import { SimpleBudgetBoard } from "@/components/simple-budget";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import { loadBudget, loadGoals, requireUser } from "@/lib/data";
import { goalHoldings } from "@/lib/goal-holdings";
import { orderGoals } from "@/lib/goal-order";
import { holdingLabel } from "@/lib/holding-label";
import {
  budgetView,
  readSimpleBudget,
  settle,
  type SimpleBudget,
} from "@/lib/simple-budget";
import { simpleBudgetSchema } from "@/lib/simple-budget-check";

export const metadata: Metadata = { title: "Budget" };

/** Budget ideas, oldest first. An idea that no longer reads is left out. */
async function loadIdeas() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("budget_ideas")
    .select("id, name, budget")
    .eq("user_id", user.id)
    .order("created_at");
  if (error)
    return { ideas: [], error: "Your budget ideas could not be loaded." };
  const ideas = (data ?? []).flatMap((i) => {
    const b = simpleBudgetSchema.safeParse(i.budget);
    return b.success
      ? [{ id: i.id, name: i.name, budget: b.data as SimpleBudget }]
      : [];
  });
  return { ideas, error: null };
}

/**
 * The Budget tab: salary, fixed costs, EMIs, Save and invest, Personal.
 * `?idea=<id>` shows a budget idea instead, a what-if copy to play with.
 */
export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ idea?: string }>;
}) {
  const [{ idea: ideaId }, { loanEmis, recordIncome }, g, loaded] =
    await Promise.all([searchParams, loadBudget(), loadGoals(), loadIdeas()]);
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  // Personal stays what you set; Save and invest takes the rest.
  const real = settle(readSimpleBudget(sheet.plan), loanEmis);
  const idea = loaded.ideas.find((i) => i.id === ideaId) ?? null;
  const shown = idea ? settle(idea.budget, loanEmis) : real;
  // The same Required a month and Your SIPs as the goal cards, in the order
  // Goals shows them (Fill from goals gives money in this order).
  const rank = new Map(
    orderGoals(g.goals, g.today).map((x, i) => [x.id, i] as const),
  );
  const needs = goalHoldings(g.goals, g.investments, g.today)
    .groups.toSorted(
      (a, b) => (rank.get(a.goal.id) ?? 0) - (rank.get(b.goal.id) ?? 0),
    )
    .flatMap(({ goal, required, ownMonthly }) =>
      required === null || (goal.loanState && goal.emisCloseFirst)
        ? []
        : [
            {
              id: goal.id,
              name: goal.name,
              type: goal.type,
              required,
              ownMonthly,
            },
          ],
    );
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
        <>
          {loaded.error && (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
            >
              {loaded.error}
            </p>
          )}
          <BudgetIdeas
            ideas={loaded.ideas.map(({ id, name }) => ({ id, name }))}
            active={idea && { id: idea.id, name: idea.name }}
            shown={shown}
            personal={budgetView(shown, loanEmis).personal}
            budgetPersonal={budgetView(real, loanEmis).personal}
            save={shown.save}
            budgetSave={real.save}
          />
          <SimpleBudgetBoard
            key={idea?.id ?? "budget"}
            budget={shown}
            ideaId={idea?.id}
            emis={loanEmis}
            needs={needs}
            goals={g.goals
              .filter((x) => !x.completed && !x.loanState)
              .map((x) => ({ id: x.id, label: x.name }))}
            funds={g.investments
              .filter((i) => i.kind === "mutual_fund" && !i.noNewMoney)
              .map((i) => ({ id: i.id, label: holdingLabel(i) }))}
          />
        </>
      )}
    </main>
  );
}
