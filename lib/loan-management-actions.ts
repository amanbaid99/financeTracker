"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";
import { todayIST } from "./dates";
const inputSchema = z.object({
  id: z.string().uuid(),
  confirmation: z.enum(["CLOSE_LOAN", "DELETE_LOAN"]),
});

/** Explicit owner-confirmed closure or removal, accessible without a payoff goal. */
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
    const linked = await supabase
      .from("goals")
      .select("id")
      .eq("user_id", user.id)
      .eq("loan_id", id)
      .limit(1);
    if (linked.error)
      return {
        ok: false as const,
        error: "Could not check the payoff goal. Try again.",
      };
    if (linked.data?.length)
      return {
        ok: false as const,
        error:
          "This loan still has a payoff goal. Mark it closed to keep that history, or delete the payoff goal before permanently removing the loan.",
      };
  }
  const today = todayIST();
  const query =
    confirmation === "CLOSE_LOAN"
      ? supabase
          .from("loans")
          .update({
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
});

/** Edit a loan's name, and its EMI, EMI day and rate when it has an EMI. */
export async function updateLoanDetails(input: unknown) {
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false as const,
      error: `Check ${parsed.error.issues[0].path.join(" ") || "your input"}: ${parsed.error.issues[0].message}`,
    };
  const { id, name, emi, emiDay, ratePct } = parsed.data;
  const { supabase, user } = await requireUser();
  const row: { name: string; emi?: number; emi_day?: number; rate?: number } = {
    name,
  };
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
