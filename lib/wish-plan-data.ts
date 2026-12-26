import "server-only";

import { cache } from "react";
import { loadBudgetSheet } from "./budget-ratio-data";
import { loadBudget, loadGoals, requireUser } from "./data";
import { addMonths, todayIST } from "./dates";
import { goalAim, isReached } from "./goal-aim";
import { goalHoldings } from "./goal-holdings";
import { orderGoals } from "./goal-order";
import type { MindItem } from "./mind";
import { salaryDates } from "./salary-month";
import { emisAsLines, readSimpleBudget, settle } from "./simple-budget";
import { paysACard } from "./spending";
import { loadSpending } from "./spending-data";
import {
  POT_LINE_ID,
  personalSpend,
  salaryWindow,
  type EmergencyInfo,
  type WishPlanInput,
} from "./wish-plan";

const DAY = 86_400_000;

/** First and last day of the month `back` months before today's. */
function monthRange(today: string, back: number) {
  const first = addMonths(`${today.slice(0, 8)}01`, -back);
  const last = addMonths(first, 1);
  const d = new Date(`${last}T00:00:00Z`);
  d.setUTCDate(0);
  return { first, last: d.toISOString().slice(0, 10) };
}

/**
 * Personal and its month (owner, 26 Dec 2026), shared by Wishlist and the
 * Status card: Personal and the pot from the budget, the salary days from
 * the bank emails, and what's been spent since the last salary.
 */
export const loadPersonalMonth = cache(async () => {
  const today = todayIST();
  const { supabase, user } = await requireUser();
  const [{ loanEmis, recordIncome }, spending, settings] = await Promise.all([
    loadBudget(),
    loadSpending().catch(() => null),
    supabase
      .from("settings")
      .select("salary_from,wishlist_pot_since")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  const budget = settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis));
  const personal = budget.personal ?? 0;
  const potAmount = budget.fixed.find((f) => f.id === POT_LINE_ID)?.amount ?? 0;
  const bills = budget.fixed
    .filter((f) => f.id !== POT_LINE_ID)
    .map((f) => f.amount);
  // Until the wishlist plan migration reaches the hosted database.
  const since = settings.error
    ? null
    : (settings.data?.wishlist_pot_since ?? null);
  const salaryFrom = settings.data?.salary_from ?? null;

  // Salary days: the last 70 days, and back to when the pot started.
  // 100 days: also the money in that the spending rules look at.
  const back = new Date(Date.now() - 100 * DAY).toISOString();
  const from =
    since && `${since}T00:00:00Z` < back ? `${since}T00:00:00Z` : back;
  const credits = await supabase
    .from("bank_transactions")
    .select("amount,party,happened_at")
    .eq("user_id", user.id)
    .eq("kind", "credit")
    .gte("happened_at", from);
  const salaries = salaryDates(
    credits.error ? [] : credits.data,
    salaryFrom,
    budget.salary,
  ).filter((d) => d <= today);
  const lastSalary = salaries.at(-1) ?? null;
  const moneyIn = (credits.error ? [] : credits.data).map((c) => ({
    amount: c.amount,
    party: c.party,
    date: todayIST(new Date(c.happened_at)),
  }));

  // What's gone from Personal since the salary, and the usual month.
  const window = salaryWindow(lastSalary, today);
  const cards = spending?.cardSpends ?? [];
  const bank = spending?.bankSpends ?? [];
  const spend = (a: string, b: string) =>
    personalSpend(cards, bank, bills, a, b, paysACard, moneyIn);
  const earliest = [...cards, ...bank]
    .map((s) => s.date)
    .sort()
    .at(0);
  const months = [1, 2, 3]
    .map((k) => monthRange(today, k))
    .filter((r) => earliest && earliest <= r.first)
    .map((r) => spend(r.first, r.last));
  const avgSpend = months.length
    ? Math.round(months.reduce((s, n) => s + n, 0) / months.length)
    : null;
  return {
    today,
    personal,
    salary: budget.salary,
    hasBudget: sheet.saved,
    potAmount,
    since,
    salaries,
    lastSalary,
    spentSinceSalary: spend(window.from, today),
    avgSpend,
  };
});

/**
 * Everything the Wishlist plan needs besides the wants: Personal and the pot,
 * the salary days, spending, and the emergency fund and next goals.
 */
export async function loadWishPlan(
  items: MindItem[],
): Promise<Omit<WishPlanInput, "items"> & { potSince: string | null }> {
  const [month, goals] = await Promise.all([loadPersonalMonth(), loadGoals()]);
  const { today, personal, potAmount, since, salaries } = month;

  // The pot: its amount for every salary since it started, less what was
  // bought from it.
  const potMonths = since ? salaries.filter((d) => d > since).length : 0;
  const potSpent = items
    .filter(
      (i) =>
        i.status === "handled" &&
        i.paidFrom === "pot" &&
        !!since &&
        !!i.doneOn &&
        i.doneOn >= since,
    )
    .reduce((s, i) => s + (i.price ?? 0), 0);

  // The emergency fund: when it's full at what it gets a month.
  const groups = goalHoldings(goals.goals, goals.investments, today).groups;
  const ef = goals.goals.find(
    (g) => g.type === "emergency_fund" && !g.loanState,
  );
  let emergency: EmergencyInfo | null = null;
  if (ef) {
    const group = groups.find((g) => g.goal.id === ef.id);
    const aim = goalAim(ef);
    const reached = isReached(ef);
    const required = group?.required ?? null;
    const own = group?.ownMonthly ?? 0;
    const monthly = required ?? own;
    const fullBy = reached
      ? null
      : required !== null && ef.targetDate
        ? ef.targetDate
        : own > 0
          ? addMonths(today, Math.ceil(Math.max(0, aim - ef.current) / own))
          : null;
    emergency = {
      name: ef.name,
      current: ef.current,
      aim,
      monthly,
      fullBy,
      reached,
    };
  }
  const nextGoals = orderGoals(goals.goals, today)
    .filter(
      (g) =>
        !g.loanState &&
        !isReached(g) &&
        g.id !== ef?.id &&
        g.type !== "savings_fund",
    )
    .map((g) => g.name);

  return {
    personal,
    salary: month.salary,
    today,
    lastSalary: month.lastSalary,
    spentSinceSalary: month.spentSinceSalary,
    avgSpend: month.avgSpend,
    pot: {
      amount: potAmount,
      balance: potAmount * potMonths - potSpent,
      since,
    },
    potSince: since,
    emergency,
    nextGoals,
  };
}
