"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";
import { categoryOf, merchantKey, TAG_CATEGORIES } from "./spending";

const schema = z.object({
  merchant: z.string().trim().min(1).max(120),
  category: z.enum(TAG_CATEGORIES),
});

/**
 * Put every spend from a merchant in a category you pick (owner, 27 Dec
 * 2026). Picking the category the fixed words already give removes your
 * tag, so it goes back to automatic.
 */
export async function tagMerchant(input: unknown) {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Pick a category and try again." };
  const { supabase, user } = await requireUser();
  const merchant = merchantKey(parsed.data.merchant);
  const { category } = parsed.data;
  const { error } =
    categoryOf(parsed.data.merchant) === category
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
  if (error) return { ok: false as const, error: "Could not save. Try again." };
  revalidatePath("/cards/spends");
  return { ok: true as const };
}
