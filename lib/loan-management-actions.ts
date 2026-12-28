"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./data";
import { todayIST } from "./dates";
const inputSchema = z.object({
  id: z.string().uuid(),
  confirmation: z.enum(["CLOSE_LOAN", "DELETE_LOAN"]),
});

/** Explicit owner-confirmed closure, or removal of the loan. */
export async function manageLoan(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false as const,
      error: "Confirm the loan action before continuing.",
    };
  const { supabase, user } = await requireUser();
  const { id, confirmation } = parsed.data;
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
  /** Left to pay, only when changed: it counts from today. */
  outstanding: z.number().int().min(0).max(1e11).optional(),
  /** A loan with no EMI: counts in Overall on Status. */
  inOverall: z.boolean().optional(),
  /** Its progress shows on Status. */
  onStatus: z.boolean().optional(),
});

/**
 * Edit a loan in one go (owner, 28 Dec 2026: one Edit, one Save): name,
 * left to pay, close-by date, Count in Overall, Show on Status, and the
 * EMI, EMI day and rate when it has an EMI.
 */
export async function updateLoanDetails(input: unknown) {
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false as const,
      error: `Check ${parsed.error.issues[0].path.join(" ") || "your input"}: ${parsed.error.issues[0].message}`,
    };
  const {
    id,
    name,
    emi,
    emiDay,
    ratePct,
    closeBy,
    outstanding,
    inOverall,
    onStatus,
  } = parsed.data;
  const { supabase, user } = await requireUser();
  const row: {
    name: string;
    emi?: number;
    emi_day?: number;
    rate?: number;
    close_by?: string | null;
    outstanding?: number;
    outstanding_as_of?: string;
    balance_confirmed_on?: string;
    in_overall?: boolean;
    on_status?: boolean;
  } = { name };
  if (outstanding !== undefined) {
    const today = todayIST();
    row.outstanding = outstanding;
    row.outstanding_as_of = today;
    row.balance_confirmed_on = today;
  }
  if (inOverall !== undefined) row.in_overall = inOverall;
  if (onStatus !== undefined) row.on_status = onStatus;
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
