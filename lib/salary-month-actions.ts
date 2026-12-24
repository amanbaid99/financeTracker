"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { budgetSheetSchema } from "@/lib/budget-sheet";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";
import { batchFor, salaryItems } from "@/lib/salary-month";
import { readSimpleBudget } from "@/lib/simple-budget";

type Result = { ok: true } | { ok: false; error: string };

const fail = (e: unknown): Result => ({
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
    const items = salaryItems(
      readSimpleBudget(
        budgetSheetSchema.safeParse(plan.data?.plan).data ?? null,
      ),
    );
    if (items.length === 0) throw new Error("!Add your costs in Budget first.");
    const ins = await supabase.from("runway_items").insert(
      items.map((i) => ({
        user_id: user.id,
        kind: "to_pay",
        label: i.label,
        amount: i.amount,
        due: null,
        batch,
      })),
    );
    if (ins.error) throw new Error(ins.error.message);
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
