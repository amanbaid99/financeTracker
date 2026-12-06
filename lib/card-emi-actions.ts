"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cardEmiRate, cardEmiStart } from "@/lib/card-emis";
import { parseISODate } from "@/lib/dates";
import { requireUser } from "@/lib/data";

type Result = { ok: true; id?: string } | { ok: false; error: string };

const schema = z.object({
  id: z.string().uuid().optional(),
  cardId: z.string().uuid(),
  name: z.string().trim().min(1, "add a name").max(60),
  amount: z.number().int().min(1, "add the amount").max(1e9),
  months: z.number().int().min(1, "add the months").max(60),
  emi: z.number().int().min(1, "add the EMI").max(1e9),
  firstEmi: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick the first EMI date"),
});

/**
 * An EMI on a card, saved as a loan linked to it. It starts one month before
 * the first EMI at the full amount, so each billed EMI takes its share off
 * and net worth counts only the principal not billed yet.
 */
export async function saveCardEmi(
  input: z.input<typeof schema>,
): Promise<Result> {
  try {
    const v = schema.parse(input);
    const rate = cardEmiRate(v.amount, v.emi, v.months);
    if (rate === null)
      return {
        ok: false,
        error: "Check: the EMIs add up to less than the amount.",
      };
    const { supabase, user } = await requireUser();
    const row = {
      name: v.name,
      type: "card",
      card_id: v.cardId,
      principal: v.amount,
      rate,
      emi: v.emi,
      total_emis: v.months,
      months_left: v.months,
      emi_day: parseISODate(v.firstEmi).d,
      first_emi: v.firstEmi,
      outstanding: v.amount,
      outstanding_as_of: cardEmiStart(v.firstEmi),
    };
    const res = v.id
      ? await supabase
          .from("loans")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", user.id)
          .select("id")
          .single()
      : await supabase
          .from("loans")
          .insert({ ...row, user_id: user.id })
          .select("id")
          .single();
    if (res.error) throw new Error(res.error.message);
    revalidatePath("/", "layout");
    return { ok: true, id: res.data.id };
  } catch (e) {
    if (e instanceof z.ZodError)
      return { ok: false, error: `Check: ${e.issues[0].message}` };
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Something went wrong",
    };
  }
}
