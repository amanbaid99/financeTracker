"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { budgetSheetSchema } from "@/lib/budget-sheet";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";
import { batchFor, salaryItems } from "@/lib/salary-month";
import {
  readSimpleBudget,
  settle,
  type SimpleBudget,
} from "@/lib/simple-budget";
import { simpleBudgetSchema } from "@/lib/simple-budget-check";

type Result = { ok: true } | { ok: false; error: string };
type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

/** Puts a budget's lines into Due this month, tagged with one batch. */
async function addBills(
  supabase: Supabase,
  userId: string,
  batch: string,
  budget: SimpleBudget,
) {
  const items = salaryItems(budget);
  if (items.length === 0) throw new Error("!Add your costs in Budget first.");
  const ins = await supabase.from("runway_items").insert(
    items.map((i) => ({
      user_id: userId,
      kind: "to_pay",
      label: i.label,
      amount: i.amount,
      due: null,
      batch,
    })),
  );
  if (ins.error) throw new Error(ins.error.message);
  return items;
}

const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error:
    e instanceof Error && e.message.startsWith("!")
      ? e.message.slice(1)
      : "Couldn't start it. Try again.",
});

/**
 * Starts the salary month: Budget's lines (not Personal, not EMIs from
 * loans) go into Due this month as To pay items, tagged with one batch. Only
 * after the owner presses Start. The server works out the lines itself,
 * checks the salary credit is really there, and remembers who pays it.
 */
export async function startSalaryMonth(input: {
  party: string;
  on: string;
}): Promise<Result> {
  try {
    const v = z
      .object({
        party: z.string().trim().min(1).max(80),
        on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .parse(input);
    if (v.on > todayIST()) throw new Error("!That day hasn't come yet.");
    const { supabase, user } = await requireUser();
    const batch = batchFor(v.on);
    // The credit's IST day, as a UTC window.
    const start = new Date(`${v.on}T00:00:00+05:30`).toISOString();
    const end = new Date(new Date(start).getTime() + 24 * 3600e3).toISOString();
    const [plan, credit, existing] = await Promise.all([
      supabase
        .from("budget_ratio_plans")
        .select("plan")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("bank_transactions")
        .select("id")
        .eq("user_id", user.id)
        .eq("kind", "credit")
        .eq("party", v.party)
        .gte("happened_at", start)
        .lt("happened_at", end)
        .limit(1),
      supabase
        .from("runway_items")
        .select("id")
        .eq("user_id", user.id)
        .eq("batch", batch)
        .limit(1),
    ]);
    if (plan.error || credit.error || existing.error) throw new Error("load");
    if (credit.data.length === 0)
      throw new Error("!Couldn't find that salary in your bank.");
    if (existing.data.length > 0)
      throw new Error("!This salary month is already started.");
    await addBills(
      supabase,
      user.id,
      batch,
      settle(
        readSimpleBudget(
          budgetSheetSchema.safeParse(plan.data?.plan).data ?? null,
        ),
      ),
    );
    // Next month, any amount from them counts as salary.
    await supabase
      .from("settings")
      .update({ salary_from: v.party })
      .eq("user_id", user.id);
    revalidatePath("/cards");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Undo a salary month: removes every To pay item it added, paid or not. */
export async function undoSalaryMonth(batch: string): Promise<Result> {
  try {
    const b = z
      .string()
      .regex(/^salary-\d{4}-\d{2}$/)
      .parse(batch);
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("runway_items")
      .delete()
      .eq("user_id", user.id)
      .eq("batch", b);
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Skip: don't start this salary month, and stop asking for it. */
export async function skipSalaryMonth(on: string): Promise<Result> {
  try {
    const d = z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .parse(on);
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("settings")
      .update({ salary_skip: batchFor(d) })
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    revalidatePath("/cards");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Budget's "Add to Due this month": the budget on screen (yours, or an
 * idea) goes into Due this month now, salary or not. Counts as this
 * month's salary month, so it's added once.
 */
export async function addBudgetToBills(
  ideaId: string | null,
): Promise<
  { ok: true; count: number; total: number } | { ok: false; error: string }
> {
  try {
    const { supabase, user } = await requireUser();
    const batch = batchFor(todayIST());
    const [source, existing] = await Promise.all([
      ideaId
        ? supabase
            .from("budget_ideas")
            .select("budget")
            .eq("user_id", user.id)
            .eq("id", z.string().uuid().parse(ideaId))
            .single()
        : supabase
            .from("budget_ratio_plans")
            .select("plan")
            .eq("user_id", user.id)
            .maybeSingle(),
      supabase
        .from("runway_items")
        .select("id")
        .eq("user_id", user.id)
        .eq("batch", batch)
        .limit(1),
    ]);
    if (source.error || existing.error) throw new Error("load");
    if (existing.data.length > 0)
      throw new Error("!This month's bills are already in Due this month.");
    const raw = source.data as { budget?: unknown; plan?: unknown } | null;
    const budget = ideaId
      ? (simpleBudgetSchema.safeParse(raw?.budget).data as
          | SimpleBudget
          | undefined)
      : readSimpleBudget(budgetSheetSchema.safeParse(raw?.plan).data ?? null);
    if (!budget) throw new Error("!That budget couldn't be read.");
    const items = await addBills(supabase, user.id, batch, settle(budget));
    revalidatePath("/cards");
    return {
      ok: true,
      count: items.length,
      total: items.reduce((t, i) => t + i.amount, 0),
    };
  } catch (e) {
    return fail(e);
  }
}
