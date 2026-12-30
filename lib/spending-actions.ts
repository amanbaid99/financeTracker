"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";
import { CATEGORIES, payeeKey } from "./spending";

const schema = z.object({
  source: z.enum(["card", "bank"]),
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  /** null: back to automatic. */
  category: z.enum(CATEGORIES).nullable(),
  /** Every spend from this payee, now and later, or just this one. */
  everyFromPayee: z.boolean(),
});

/**
 * Move a spend to a category you pick (owner, 30 Dec 2026). For every
 * spend from the payee, the payee gets your category and this spend's own
 * one is cleared, so the payee's applies. For just this spend, only it
 * changes. A null category goes back to what the app gives it.
 */
export async function setSpendCategory(input: unknown) {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Pick a category and try again." };
  const { source, id, name, category, everyFromPayee } = parsed.data;
  const { supabase, user } = await requireUser();
  const table = source === "card" ? "card_transactions" : "bank_transactions";
  const merchant = payeeKey(name);
  if (everyFromPayee) {
    const tag =
      category === null
        ? await supabase
            .from("merchant_categories")
            .delete()
            .eq("user_id", user.id)
            .eq("merchant", merchant)
        : await supabase
            .from("merchant_categories")
            .upsert(
              { user_id: user.id, merchant, category },
              { onConflict: "user_id,merchant" },
            );
    if (tag.error)
      return { ok: false as const, error: "Could not save. Try again." };
  }
  const own = everyFromPayee ? null : category;
  const { data, error } = await supabase
    .from(table)
    .update({ category: own })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length)
    return { ok: false as const, error: "Could not save. Try again." };
  revalidatePath("/cards/spends");
  return { ok: true as const };
}
