"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";

type Result = { ok: true } | { ok: false; error: string };

/** Saves the bank balance the owner typed, dated today (IST). */
export async function saveBankBalance(amount: number): Promise<Result> {
  const parsed = z.number().int().min(-1e12).max(1e12).safeParse(amount);
  if (!parsed.success)
    return { ok: false, error: "Type a whole rupee amount." };
  const { supabase, user } = await requireUser();
  // The moment it's typed: emailed payments after this come off it.
  const older = {
    user_id: user.id,
    bank_balance: parsed.data,
    bank_balance_on: todayIST(),
  };
  // Newest columns first; older ones until the bank migrations reach the
  // hosted database.
  const tries = [
    {
      ...older,
      bank_balance_at: new Date().toISOString(),
      bank_balance_emailed: false,
    },
    { ...older, bank_balance_at: new Date().toISOString() },
    older,
  ];
  let error: { code?: string } | null = null;
  for (const row of tries) {
    ({ error } = await supabase
      .from("settings")
      .upsert(row, { onConflict: "user_id" }));
    if (error?.code !== "42703" && error?.code !== "PGRST204") break;
  }
  if (error) return { ok: false, error: "Could not save. Try again." };
  revalidatePath("/cards");
  return { ok: true };
}

/**
 * Takes a card bill off the bank balance when the owner marks it paid and
 * asks to (never on its own), or puts it back with `undo`. The amount comes
 * from the saved bill. The balance's date stays as it was: this is the
 * owner's sum, not a fresh figure from the bank.
 */
export async function payBillFromBank(input: {
  billId: string;
  undo?: boolean;
}): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  const parsed = z
    .object({ billId: z.string().uuid(), undo: z.boolean().optional() })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "Could not find that bill." };
  const { supabase, user } = await requireUser();
  const [billRes, bankRes] = await Promise.all([
    supabase
      .from("card_bills")
      .select("amount")
      .eq("id", parsed.data.billId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("settings")
      .select("bank_balance")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (billRes.error || bankRes.error)
    return { ok: false, error: "Could not save. Try again." };
  if (!billRes.data) return { ok: false, error: "Could not find that bill." };
  const bank = bankRes.data?.bank_balance;
  if (bank == null) return { ok: false, error: "Add your bank balance first." };
  const amount = billRes.data.amount;
  const balance = parsed.data.undo ? bank + amount : bank - amount;
  const { error } = await supabase
    .from("settings")
    .update({ bank_balance: balance })
    .eq("user_id", user.id);
  if (error) return { ok: false, error: "Could not save. Try again." };
  revalidatePath("/cards", "layout");
  return { ok: true, balance };
}
