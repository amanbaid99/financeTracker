import { formatINR } from "@/lib/format";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BudgetIdeas } from "@/components/budget-ideas";
import { BudgetToBills } from "@/components/budget-to-bills";
import { SimpleBudgetBoard } from "@/components/simple-budget";
import { loadBudgetSheet } from "@/lib/budget-ratio-data";
import { loadBudget, loadGoals, loadLoans, requireUser } from "@/lib/data";
import { closePlan } from "@/lib/loan-close";
import { loanView } from "@/lib/loans";
import { goalHoldings } from "@/lib/goal-holdings";
import { orderGoals } from "@/lib/goal-order";
import { holdingLabel } from "@/lib/holding-label";
import {
  budgetView,
  emisAsLines,
  readSimpleBudget,
  settle,
  type SimpleBudget,
} from "@/lib/simple-budget";
import { simpleBudgetSchema } from "@/lib/simple-budget-check";

/** Left out of the Budget split: Don't count in Budget, or employer-paid. */
const outsideBudget = (i: { noNewMoney?: boolean; paidByEmployer?: boolean }) =>
  !!i.noNewMoney || !!i.paidByEmployer;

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
  const real = settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis));
  const idea = loaded.ideas.find((i) => i.id === ideaId) ?? null;
  const shown = idea ? settle(emisAsLines(idea.budget, loanEmis)) : real;
  // Save and invest is split by goal, in the order Goals shows them, using
  // the same Required a month as the goal cards. Under each goal: the
  // holdings linked to it that can take new money.
  const rank = new Map(
    orderGoals(g.goals, g.today).map((x, i) => [x.id, i] as const),
  );
  const goalNeeds = goalHoldings(g.goals, g.investments, g.today)
    .groups.toSorted(
      (a, b) => (rank.get(a.goal.id) ?? 0) - (rank.get(b.goal.id) ?? 0),
    )
    .flatMap(({ goal, required, rows }) => {
      if (required === null) return [];
      // A goal with nothing to put in shows only if you set an amount on it.
      const pinned = shown.lines.some(
        (l) => l.goalId === goal.id && l.holdingId,
      );
      if (required <= 0 && !pinned) return [];
      return [
        {
          id: goal.id,
          name: goal.name,
          type: goal.type,
          required,
          fixed: goal.type === "savings_fund",
          // Don't count in Budget, or paid by your employer (owner, 26 Dec
          // 2026): no share of Save and invest, shown greyed under the goal.
          holdings: rows
            .filter((r) => !outsideBudget(r.investment))
            .map((r) => ({
              id: r.investment.id,
              name: holdingLabel(r.investment),
              category: r.investment.category,
            })),
          outside: rows
            .filter((r) => outsideBudget(r.investment))
            .map((r) => ({
              id: r.investment.id,
              name: holdingLabel(r.investment),
              note:
                r.investment.paidByEmployer && r.investment.monthlySip > 0
                  ? `${formatINR(r.investment.monthlySip)} a month from your employer`
                  : r.investment.paidByEmployer
                    ? "Paid by your employer"
                    : "Not counted in Budget",
            })),
        },
      ];
    });
  // A loan with a Close it by date is a row too (owner, 26 Dec 2026): what
  // closing it by then needs a month, sitting on the loan with no
  // investment. Right after the emergency fund, before other goals.
  const loanNeeds = loans.flatMap((loan) => {
    if (loan.cardId) return [];
    const v = loanView(loan, g.today);
    if (v.closed) return [];
    const plan = closePlan(v.state, loan.closeBy, g.today);
    if (plan?.kind !== "save") return [];
    return [
      {
        id: loan.id,
        name: loan.name,
        type: "loan",
        required: plan.monthly,
        holdings: [],
      },
    ];
  });
  // Order: the emergency fund, then always-keep pots (owner, 26 Dec 2026),
  // then loans to close, then the rest.
  const efEnd = goalNeeds.findLastIndex((n) => n.type === "emergency_fund");
  const before = goalNeeds.slice(0, efEnd + 1);
  const after = goalNeeds.slice(efEnd + 1);
  const keep = new Set(g.goals.filter((x) => x.keepFull).map((x) => x.id));
  const needs = [
    ...before,
    ...after.filter((n) => keep.has(n.id)),
    ...loanNeeds,
    ...after.filter((n) => !keep.has(n.id)),
  ];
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
          />
          {/* Phone: last. Laptop: beside the title. Once there's a salary. */}
          {shown.salary > 0 && (
            <div className="lg:absolute lg:right-0 lg:top-0 lg:!mt-0">
              <BudgetToBills
                key={`bills-${idea?.id ?? "budget"}`}
                ideaId={idea?.id ?? null}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}
