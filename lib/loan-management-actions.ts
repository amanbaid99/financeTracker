"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";
import { todayIST } from "./dates";
const inputSchema = z.object({
  id: z.string().uuid(),
  confirmation: z.enum(["CLOSE_LOAN", "DELETE_LOAN"]),
});

/** Explicit owner-confirmed closure, or removal of the loan and its payoff goal. */
export async function manageLoan(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false as const,
      error: "Confirm the loan action before continuing.",
    };
  const { supabase, user } = await requireUser();
  const { id, confirmation } = parsed.data;
  if (confirmation === "DELETE_LOAN") {
    // Payoff goals can't be opened on their own (owner, 21 Dec 2026), so
    // deleting the loan deletes its payoff goal too. Linked investments stay.
    const goals = await supabase
      .from("goals")
      .delete()
      .eq("user_id", user.id)
      .eq("loan_id", id);
    if (goals.error)
      return {
        ok: false as const,
        error: "Could not delete the payoff goal. Try again.",
      };
  }
  const today = todayIST();
  const query =
    confirmation === "CLOSE_LOAN"
      ? supabase.from("loans").update({
          outstanding: 0,
          outstanding_as_of: today,
          balance_confirmed_on: today,
        })
      : supabase.from("loans").delete();
  const result = await query
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .single();
  if (result.error)
    return {
      ok: false as const,
      error:
        "Could not update this loan. It may have changed; reload and try again.",
    };
  revalidatePath("/", "layout");
  return { ok: true as const };
}

const detailsSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1, "add a name").max(60),
  /** Only sent for a loan with an EMI. */
  emi: z.number().int().min(1).max(1e11).optional(),
  emiDay: z.number().int().min(1).max(31).optional(),
  ratePct: z.number().min(0).max(60).optional(),
  /** Close it by (optional, any loan); null clears it. */
  closeBy: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

/** Edit a loan's name and close-by date, and its EMI, EMI day and rate when it has an EMI. */
export async function updateLoanDetails(input: unknown) {
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false as const,
      error: `Check ${parsed.error.issues[0].path.join(" ") || "your input"}: ${parsed.error.issues[0].message}`,
    };
  const { id, name, emi, emiDay, ratePct, closeBy } = parsed.data;
  const { supabase, user } = await requireUser();
  const row: {
    name: string;
    emi?: number;
    emi_day?: number;
    rate?: number;
    close_by?: string | null;
  } = { name };
  if (closeBy !== undefined) row.close_by = closeBy;
  if (emi !== undefined) row.emi = emi;
  if (emiDay !== undefined) row.emi_day = emiDay;
  if (ratePct !== undefined) row.rate = ratePct;
  const result = await supabase
    .from("loans")
    .update(row)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .single();
  if (result.error)
    return {
      ok: false as const,
      error: "Could not save this loan. Reload and try again.",
    };
  revalidatePath("/", "layout");
  return { ok: true as const };
}

/**
 * Count a loan with no EMI in Overall on Status, or leave it out (owner,
 * 26 Dec 2026): money owed to family needn't weigh on the big number.
 */
export async function setLoanInOverall(input: unknown) {
  const parsed = z
    .object({ id: z.string().uuid(), on: z.boolean() })
    .safeParse(input);
  if (!parsed.success)
    return {
      ok: false as const,
      error: "That loan is gone. Reload and try again.",
    };
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("loans")
    .update({ in_overall: parsed.data.on })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);
  if (error) return { ok: false as const, error: "Could not save. Try again." };
  revalidatePath("/", "layout");
  return { ok: true as const };
}
