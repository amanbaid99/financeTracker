import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BudgetIdeas } from "@/components/budget-ideas";
import { SimpleBudgetBoard } from "@/components/simple-budget";
import { loadOwnBudget } from "@/lib/budget-load";
import { requireUser } from "@/lib/data";
import { budgetView, type SimpleBudget } from "@/lib/simple-budget";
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
 * The Budget tab, on its own (owner, 28 Dec 2026): salary, monthly lines,
 * Personal, and Save and invest as items you set by hand. Nothing here
 * reads goals, investments or loans. `?idea=<id>` shows a budget idea, a
 * what-if copy to play with.
 */
export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ idea?: string; do?: string }>;
}) {
  const [{ idea: ideaId, do: action }, own, loaded] = await Promise.all([
    searchParams,
    loadOwnBudget(),
    loadIdeas(),
  ]);
  // I have extra money lives on Status now.
  if (action === "extra") redirect("/cards?do=extra");
  const real = own.budget;
  const found = loaded.ideas.find((i) => i.id === ideaId) ?? null;
  const idea = found && { ...found, budget: await own.migrate(found.budget) };
  const shown = idea ? idea.budget : real;
  return (
    <main className="page-wide relative space-y-4">
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Budget
      </h1>
      {own.error || !real || !shown ? (
        <p
          role="alert"
          className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
        >
          {own.error ?? "Your saved budget could not be loaded."}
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
            holdings={own.holdings}
          />
        </>
      )}
    </main>
  );
}
