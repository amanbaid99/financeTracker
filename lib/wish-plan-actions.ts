"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadBudgetSheet } from "./budget-ratio-data";
import { loadBudget, requireUser } from "./data";
import { todayIST } from "./dates";
import { checkSimpleBudget } from "./simple-budget-check";
import { emisAsLines, readSimpleBudget, settle } from "./simple-budget";
import { POT_LINE_ID, POT_LINE_NAME } from "./wish-plan";

type Result = { ok: true } | { ok: false; error: string };

/**
 * Start, change or stop the Wishlist pot (owner, 26 Dec 2026), from a
 * prefilled form the owner saves. The pot is a "Wishlist pot" line in the
 * budget, marked Personal, and Personal goes down by the same amount, so
 * Save and invest stays as it was. 0 stops it and gives the money back to
 * Personal. The start day is kept while the pot runs.
 */
export async function setWishlistPot(input: {
  amount: unknown;
}): Promise<Result> {
  const amount = z.number().int().min(0).max(1e8).safeParse(input.amount);
  if (!amount.success)
    return { ok: false, error: "Enter an amount in rupees." };
  const { supabase, user } = await requireUser();
  const { loanEmis, recordIncome } = await loadBudget();
  const sheet = await loadBudgetSheet(recordIncome, loanEmis);
  if (sheet.error || !sheet.saved)
    return { ok: false, error: "Set up your budget first, on Budget." };
  const b = settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis));
  const old = b.fixed.find((f) => f.id === POT_LINE_ID)?.amount ?? 0;
  const personal = (b.personal ?? 0) + old - amount.data;
  if (personal < 0)
    return { ok: false, error: "That's more than your Personal a month." };
  const fixed = [
    ...b.fixed.filter((f) => f.id !== POT_LINE_ID),
    ...(amount.data > 0
      ? [
          {
            id: POT_LINE_ID,
            name: POT_LINE_NAME,
            amount: amount.data,
            kind: "personal" as const,
          },
        ]
      : []),
  ];
  const checked = await checkSimpleBudget({ ...b, fixed, personal });
  if (!checked.ok) return checked;
  const { error } = await supabase.from("budget_ratio_plans").upsert({
    user_id: user.id,
    plan: checked.sheet,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: "Could not save. Try again." };
  if (amount.data === 0 || old === 0) {
    const { error: e } = await supabase.from("settings").upsert(
      {
        user_id: user.id,
        wishlist_pot_since: amount.data === 0 ? null : todayIST(),
      },
      { onConflict: "user_id" },
    );
    if (e) return { ok: false, error: "Could not save. Try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Really want or Nice to have, for the plan's order. */
export async function setMindReally(input: {
  id: unknown;
  really: unknown;
}): Promise<Result> {
  const id = z.string().uuid().safeParse(input.id);
  const really = z.boolean().safeParse(input.really);
  if (!id.success || !really.success)
    return { ok: false, error: "That want is gone. Reload and try again." };
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("mind_items")
    .update({ really: really.data, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error) return { ok: false, error: "Could not save. Try again." };
  if (!data?.length)
    return { ok: false, error: "That want is gone. Reload and try again." };
  revalidatePath("/wishlist");
  return { ok: true };
}
