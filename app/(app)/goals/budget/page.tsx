import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BudgetIdeas } from "@/components/budget-ideas";
import { SimpleBudgetBoard } from "@/components/simple-budget";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import { budgetNeeds, itemsToPins } from "@/lib/budget-goals";
import { loadBudget, loadGoals, loadLoans, requireUser } from "@/lib/data";
import {
  budgetView,
  emisAsLines,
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
  searchParams: Promise<{ idea?: string; do?: string }>;
}) {
  const [
    { idea: ideaId, do: action },
    { loanEmis, recordIncome },
    g,
    loaded,
    loans,
  ] = await Promise.all([
    searchParams,
    loadBudget(),
    loadGoals(),
    loadIdeas(),
    loadLoans(),
  ]);
  // I have extra money lives on Status now.
  if (action === "extra") redirect("/cards?do=extra");
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  // Personal stays what you set; Save and invest takes the rest. EMIs are
  // lines you edit like any other: loans don't add theirs (owner, 16 Dec
  // 2026). An older budget gets today's loan EMIs as lines once.
  const real = settle(
    itemsToPins(emisAsLines(readSimpleBudget(sheet.plan), loanEmis), g.goals),
  );
  const idea = loaded.ideas.find((i) => i.id === ideaId) ?? null;
  const shown = idea
    ? settle(itemsToPins(emisAsLines(idea.budget, loanEmis), g.goals))
    : real;
  const needs = budgetNeeds({
    goals: g.goals,
    investments: g.investments,
    loans,
    lines: shown.lines,
    today: g.today,
    save: shown.save,
    sipStart: shown.sipStart,
  });
  return (
    <main className="page-wide relative space-y-4">
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Budget
      </h1>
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
            personal={budgetView(shown).personal}
            budgetPersonal={budgetView(real).personal}
            save={shown.save}
            budgetSave={real.save}
          />
          <SimpleBudgetBoard
            key={idea?.id ?? "budget"}
            budget={shown}
            ideaId={idea?.id}
            goals={needs}
            // From Spending: over Personal on needs (owner, 30 Dec 2026).
            openPersonal={action === "personal"}
          />
        </>
      )}
    </main>
  );
}
