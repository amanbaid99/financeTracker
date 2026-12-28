import "server-only";

import { z } from "zod";
import { budgetSheetSchema, type BudgetSheet } from "./budget-sheet";
import { requireUser } from "./data";
import { LINE_KINDS, toSheet, type SimpleBudget } from "./simple-budget";

export const simpleBudgetSchema = z.object({
  salary: z.number().int().min(1, "Enter your monthly salary.").max(1e9),
  fixed: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1, "Name each cost.").max(80),
        amount: z.number().int().min(0).max(1e9),
        kind: z.enum(LINE_KINDS).optional(),
      }),
    )
    .max(50),
  save: z.number().int().min(0).max(1e9),
  lines: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1, "Name each line.").max(60),
        amount: z.number().int().min(0).max(1e9),
        goalId: z.string().uuid().nullable(),
        holdingId: z.string().uuid().nullable().optional(),
        wholeGoal: z.boolean().optional(),
        item: z.boolean().optional(),
        saveKind: z.enum(["savings", "investments"]).optional(),
      }),
    )
    .max(30),
  fundIds: z.array(z.string().uuid()).max(50),
  emiOverrides: z.record(z.string().uuid(), z.number().int().min(0).max(1e9)),
  personal: z.number().int().min(-1e9).max(1e9).optional(),
  emisByHand: z.boolean().optional(),
  itemsByHand: z.boolean().optional(),
  hiddenHoldings: z.array(z.string().uuid()).max(200).optional(),
});

type Checked =
  | { ok: true; budget: SimpleBudget; sheet: BudgetSheet }
  | { ok: false; error: string };

/**
 * Checks a budget from the browser: amounts, and that every goal, fund and
 * loan it names is yours. Used by the budget and by budget ideas. A goal,
 * fund or loan that was deleted since is dropped: the line stays, unlinked.
 */
export async function checkSimpleBudget(input: unknown): Promise<Checked> {
  const parsed = simpleBudgetSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the amounts.",
    };
  const { supabase, user } = await requireUser();
  const goalIds = [
    ...new Set(parsed.data.lines.flatMap((l) => (l.goalId ? [l.goalId] : []))),
  ];
  const fundIds = [
    ...new Set([
      ...parsed.data.fundIds,
      ...parsed.data.lines.flatMap((l) => (l.holdingId ? [l.holdingId] : [])),
    ]),
  ];
  // A loan with a Close it by date is a row in Save and invest (owner, 26
  // Dec 2026): an amount set on it names the loan as its goal.
  const loanIds = [
    ...new Set([...Object.keys(parsed.data.emiOverrides), ...goalIds]),
  ];
  const owned = (table: "goals" | "holdings" | "loans", ids: string[]) =>
    ids.length
      ? supabase.from(table).select("id").eq("user_id", user.id).in("id", ids)
      : Promise.resolve({ data: [], error: null });
  const [goals, funds, loans] = await Promise.all([
    owned("goals", goalIds),
    owned("holdings", fundIds),
    owned("loans", loanIds),
  ]);
  if (goals.error || funds.error || loans.error)
    return { ok: false, error: "Could not check your budget. Try again." };
  const ids = (rows: { id: string }[] | null) =>
    new Set((rows ?? []).map((r) => r.id));
  const ownLoans = ids(loans.data);
  const ownGoals = new Set([...ids(goals.data), ...ownLoans]);
  const ownFunds = ids(funds.data);
  const budget: SimpleBudget = {
    ...parsed.data,
    lines: parsed.data.lines
      // An amount set on a holding that's gone, or under a goal that's gone.
      .filter(
        (l) =>
          // An item: a typed name, or a holding that's still yours.
          (l.item && (!l.holdingId || ownFunds.has(l.holdingId))) ||
          (!l.item && !l.holdingId && !l.wholeGoal) ||
          ((!l.holdingId || ownFunds.has(l.holdingId)) &&
            !!l.goalId &&
            ownGoals.has(l.goalId)),
      )
      .map((l) =>
        l.goalId && !ownGoals.has(l.goalId) ? { ...l, goalId: null } : l,
      ),
    fundIds: parsed.data.fundIds.filter((id) => ownFunds.has(id)),
    emiOverrides: Object.fromEntries(
      Object.entries(parsed.data.emiOverrides).filter(([id]) =>
        ownLoans.has(id),
      ),
    ),
  };
  const sheet = budgetSheetSchema.safeParse(toSheet(budget));
  if (!sheet.success)
    return {
      ok: false,
      error: sheet.error.issues[0]?.message ?? "Check the amounts.",
    };
  return { ok: true, budget, sheet: sheet.data };
}
