import "server-only";
import {
  budgetNeeds,
  itemsFromGoals,
  linkItems,
  type BudgetHolding,
} from "./budget-migrate";
import { holdingLabel } from "./holding-label";
import { saveKindOf } from "./save-split";
import { budgetSheetSchema, readBudgetSheet } from "./budget-sheet";
import { loadGoals, loadLoans, loadSnapshot, requireUser } from "./data";
import { loanView } from "./loans";
import {
  emisAsLines,
  readSimpleBudget,
  settle,
  type SimpleBudget,
} from "./simple-budget";

/** Already on its own: EMIs typed by hand and Save and invest as items. */
const onItsOwn = (b: SimpleBudget) => !!b.emisByHand && !!b.itemsByHand;

/**
 * Every holding on Net worth, for Save and invest's rows (owner, 28 Dec
 * 2026): shown always, at ₹0 when it gets nothing this month.
 */
export async function loadBudgetHoldings(): Promise<BudgetHolding[]> {
  const { investments } = await loadGoals();
  return investments
    .map((i) => ({
      id: i.id,
      name: holdingLabel(i).slice(0, 60),
      saveKind: saveKindOf("", i.category),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

/**
 * The saved budget (owner, 28 Dec 2026): it reads nothing from goals or
 * loans; investments only for their names on Save and invest's rows. Only a budget saved before then reads them
 * once, to keep today's EMIs and Save and invest amounts as its own lines.
 * `migrate` does the same for a budget idea.
 */
export async function loadOwnBudget(): Promise<{
  budget: SimpleBudget | null;
  error: string | null;
  holdings: BudgetHolding[];
  migrate: (b: SimpleBudget) => Promise<SimpleBudget>;
}> {
  const { supabase, user } = await requireUser();
  const [snap, saved] = await Promise.all([
    loadSnapshot(),
    supabase
      .from("budget_ratio_plans")
      .select("plan")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  // A new budget starts from the income you recorded, if any.
  const income = snap.incomes
    .filter((i) => i.active)
    .reduce((s, i) => s + i.amount_monthly, 0);
  const old = async () => {
    const [loans, g] = await Promise.all([loadLoans(), loadGoals()]);
    const emis = loans
      .map((l) => ({ id: l.id, name: l.name, view: loanView(l, g.today) }))
      .filter((x) => !x.view.closed && x.view.state.emi > 0)
      .map((x) => ({ id: x.id, name: x.name, emi: x.view.state.emi }));
    const fix = (b: SimpleBudget) => {
      const withEmis = settle(emisAsLines(b, emis));
      return settle(
        itemsFromGoals(
          withEmis,
          budgetNeeds({
            goals: g.goals,
            investments: g.investments,
            loans,
            lines: withEmis.lines,
            today: g.today,
          }),
        ),
      );
    };
    return { emis, fix };
  };
  const holdings = await loadBudgetHoldings();
  const migrate = async (b: SimpleBudget) =>
    linkItems(onItsOwn(b) ? settle(b) : (await old()).fix(b), holdings);
  if (saved.error)
    return {
      budget: null,
      error:
        "Your saved budget could not be loaded. Reload before making changes.",
      migrate,
      holdings,
    };
  const raw = saved.data?.plan ?? null;
  const parsed = budgetSheetSchema.safeParse(raw);
  const own = raw === null || (parsed.success && !!parsed.data.emisByHand);
  // Older sheets need loan EMIs to read; on its own, no loans are read.
  const sheet = own
    ? readBudgetSheet(raw, income, [])
    : readBudgetSheet(
        raw,
        income,
        (await old()).emis.map((e) => ({ id: e.id, name: e.name, emi: e.emi })),
      );
  if (!sheet)
    return {
      budget: null,
      error: "Your saved budget needs checking. Reload before making changes.",
      migrate,
      holdings,
    };
  // A new budget has no goal split to keep.
  const read = readSimpleBudget(sheet);
  const budget =
    raw === null
      ? settle({ ...read, emisByHand: true, itemsByHand: true })
      : await migrate(read);
  return { budget, error: null, migrate, holdings };
}
