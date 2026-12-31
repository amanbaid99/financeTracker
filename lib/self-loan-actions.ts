"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";

// The self loan's log (owner, 31 Dec 2026): Took out adds to it, Paid back
// takes off it. The goal's target follows in the database.

type Result = { ok: true } | { ok: false; error: string };

const entrySchema = z.object({
  kind: z.enum(["took", "paid"]),
  amount: z.number().int().min(1, "add an amount").max(100_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick a date"),
  note: z.string().trim().max(60).nullable(),
});

function done(): Result {
  revalidatePath("/cards");
  revalidatePath("/goals");
  revalidatePath("/goals/budget");
  return { ok: true };
}

export async function addSelfLoanEntry(
  input: z.input<typeof entrySchema>,
): Promise<Result> {
  try {
    const v = entrySchema.parse(input);
    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("self_loan_entries").insert({
      user_id: user.id,
      kind: v.kind,
      amount: v.amount,
      on_date: v.date,
      note: v.note || null,
    });
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    if (e instanceof z.ZodError)
      return { ok: false, error: `Check the form: ${e.issues[0].message}` };
    return { ok: false, error: "Could not save. Try again." };
  }
}

export async function deleteSelfLoanEntry(id: string): Promise<Result> {
  try {
    const v = z.string().uuid().parse(id);
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("self_loan_entries")
      .delete()
      .eq("id", v)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return done();
  } catch {
    return { ok: false, error: "Could not remove it. Try again." };
  }
}
