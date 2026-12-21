"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";

const planSchema = z
  .string()
  .max(2000, "Keep the plan under 2,000 letters.")
  .transform((s) => s.trim() || null);

/** Saves the plan you wrote on Status. Empty clears it. */
export async function savePlan(
  input: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check it." };
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("settings")
    .upsert(
      { user_id: user.id, plan_text: parsed.data },
      { onConflict: "user_id" },
    );
  if (error) return { ok: false, error: "Could not save. Try again." };
  revalidatePath("/cards");
  return { ok: true };
}
