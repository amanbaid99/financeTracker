"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";

type Result = { ok: true } | { ok: false; error: string };

/** Saves the bank balance the owner typed, dated today (IST). */
export async function saveBankBalance(amount: number): Promise<Result> {
  const parsed = z.number().int().min(-1e12).max(1e12).safeParse(amount);
  if (!parsed.success) return { ok: false, error: "Type a whole rupee amount." };
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("settings")
    .upsert(
      { user_id: user.id, bank_balance: parsed.data, bank_balance_on: todayIST() },
      { onConflict: "user_id" },
    );
  if (error) return { ok: false, error: "Could not save. Try again." };
  revalidatePath("/cards");
  return { ok: true };
}
