"use server";

import { benefitDraftSchema, emptyBenefits } from "@/lib/card-benefits";
import { cardStrategySchema } from "@/lib/card-strategy";
import { cashbackSchema, type CashbackBucket } from "@/lib/card-cashback";
import type { Json } from "@/lib/supabase/database.types";
import { todayIST } from "@/lib/dates";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SPEND_CATEGORY_KEYS } from "@/lib/card-advisor";
import { createClient } from "@/lib/supabase/server";
import { CARD_COLOR_KEYS, type CardColor } from "@/lib/card-colors";

type Result = { ok: true; id?: string } | { ok: false; error: string };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");
  return { supabase, userId: data.claims.sub };
}

function fail(e: unknown): Result {
  if (e instanceof z.ZodError) {
    const first = e.issues[0];
    return {
      ok: false,
      error: `Check ${first.path.join(" ") || "your input"}: ${first.message}`,
    };
  }
  return {
    ok: false,
    error: e instanceof Error ? e.message : "Something went wrong",
  };
}

function done(id?: string): Result {
  // The card pages under /cards too.
  revalidatePath("/cards", "layout");
  revalidatePath("/goals");
  return { ok: true, id };
}

const money = z.number().int().min(0).max(1e12);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick a date");

const cardSchema = z.object({
  createId: z.string().uuid().optional(),
  id: z.string().uuid().nullable(),
  label: z.string().trim().min(1, "name the card").max(40),
  annualFee: money.nullable(),
  statementDay: z.number().int().min(1).max(31).nullable().optional(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  yearStart: isoDate.nullable(),
  rewards: z.string().trim().max(200).nullable(),
  benefits: z.array(z.string().trim().min(1).max(120)).max(30),
  reviewedBenefits: benefitDraftSchema.optional(),
  humanConfirmed: z.literal(true).optional(),
  bestFor: z.array(z.enum(SPEND_CATEGORY_KEYS)).max(20).optional(),
  color: z
    .enum(CARD_COLOR_KEYS as [CardColor, ...CardColor[]])
    .nullable()
    .optional(),
  last4: z
    .string()
    .regex(/^\d{4}$/, "use the last 4 digits")
    .nullable()
    .optional(),
  addonLast4: z
    .string()
    .regex(/^\d{4}$/, "use the add-on card's last 4 digits")
    .nullable()
    .optional(),
});

export async function saveCard(
  input: z.input<typeof cardSchema>,
): Promise<Result> {
  try {
    const v = cardSchema.parse(input);
    if (v.addonLast4 && v.addonLast4 === v.last4)
      throw new Error("The add-on card needs its own last 4 digits.");
    if (v.reviewedBenefits && !v.humanConfirmed)
      throw new Error("Check the brochure terms before saving.");
    const { supabase, userId } = await session();
    const row = {
      ...(v.reviewedBenefits
        ? {
            feature_details: {
              ...v.reviewedBenefits,
              version: 1,
              reviewedAt: new Date().toISOString(),
            },
          }
        : {}),
      label: v.label,
      annual_fee: v.annualFee,
      ...(v.statementDay !== undefined
        ? { statement_day: v.statementDay }
        : {}),
      ...(v.dueDay !== undefined ? { due_day: v.dueDay } : {}),
      year_start: v.yearStart,
      rewards: v.rewards || null,
      benefits: v.benefits,
      ...(v.bestFor ? { best_for: [...new Set(v.bestFor)] } : {}),
      ...(v.color !== undefined ? { color: v.color } : {}),
      ...(v.last4 !== undefined ? { last4: v.last4 } : {}),
      ...(v.addonLast4 !== undefined ? { addon_last4: v.addonLast4 } : {}),
    };
    const res = v.id
      ? await supabase
          .from("credit_cards")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", userId)
          .select("id")
          .single()
      : await supabase
          .from("credit_cards")
          [v.createId ? "upsert" : "insert"]({
            ...row,
            user_id: userId,
            ...(v.createId ? { id: v.createId } : {}),
          })
          .select("id")
          .single();
    if (res.error) throw new Error(res.error.message);
    return done(res.data.id);
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCard(id: string): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("credit_cards")
      .delete()
      .eq("id", z.string().uuid().parse(id))
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

const milestoneSchema = z
  .object({
    createId: z.string().uuid().optional(),
    id: z.string().uuid().nullable(),
    cardId: z.string().uuid(),
    name: z.string().trim().min(1, "name the milestone").max(80),
    target: money.min(1, "add the spend target"),
    period: z.enum(["card_year", "calendar_year", "quarter", "month", "once"]),
    deadline: isoDate.nullable(),
    reward: z.string().trim().max(120).nullable(),
  })
  .refine((v) => v.period !== "once" || v.deadline, {
    message: "pick the date it must be done by",
    path: ["deadline"],
  });

export async function saveMilestone(
  input: z.input<typeof milestoneSchema>,
): Promise<Result> {
  try {
    const v = milestoneSchema.parse(input);
    const { supabase, userId } = await session();
    const row = {
      card_id: v.cardId,
      name: v.name,
      target: v.target,
      period: v.period,
      deadline: v.period === "once" ? v.deadline : null,
      reward: v.reward || null,
    };
    const res = v.id
      ? await supabase
          .from("card_milestones")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", userId)
          .select("id")
          .single()
      : await supabase
          .from("card_milestones")
          [v.createId ? "upsert" : "insert"]({
            ...row,
            user_id: userId,
            ...(v.createId ? { id: v.createId } : {}),
          })
          .select("id")
          .single();
    if (res.error) throw new Error(res.error.message);
    return done(res.data.id);
  } catch (e) {
    return fail(e);
  }
}

export async function deleteMilestone(id: string): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("card_milestones")
      .delete()
      .eq("id", z.string().uuid().parse(id))
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

const billSchema = z.object({
  id: z.string().uuid().nullable(),
  cardId: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/, "pick the statement month"),
  amount: money,
  dueDate: isoDate.nullable(),
  paid: z.boolean(),
  note: z.string().trim().max(120).nullable(),
});

/** Logs a month's bill. A month already logged must be edited instead. */
export async function saveBill(
  input: z.input<typeof billSchema>,
): Promise<Result> {
  try {
    const v = billSchema.parse(input);
    const { supabase, userId } = await session();
    const row = {
      card_id: v.cardId,
      month: `${v.month}-01`,
      amount: v.amount,
      due_date: v.dueDate,
      paid: v.paid,
      note: v.note || null,
    };
    const res = v.id
      ? await supabase
          .from("card_bills")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", userId)
          .select("id")
          .single()
      : await supabase
          .from("card_bills")
          .insert({ ...row, user_id: userId })
          .select("id")
          .single();
    if (res.error) {
      if (res.error.code === "23505")
        throw new Error("That month already has a bill. Edit it instead.");
      throw new Error(res.error.message);
    }
    return done(res.data.id);
  } catch (e) {
    return fail(e);
  }
}

export async function setBillPaid(input: {
  id: string;
  paid: boolean;
}): Promise<Result> {
  try {
    const v = z
      .object({ id: z.string().uuid(), paid: z.boolean() })
      .parse(input);
    const { supabase, userId } = await session();
    const bill = await supabase
      .from("card_bills")
      .update({ paid: v.paid })
      .eq("id", v.id)
      .eq("user_id", userId)
      .select("card_id,amount")
      .single();
    if (bill.error) throw new Error(bill.error.message);
    // Paying the bill takes it off the card's outstanding as a credit
    // (owner, 14 Dec 2026); Undo takes the credit away again.
    const sourceId = `bill-paid:${v.id}`;
    const credit = v.paid
      ? bill.data.amount > 0
        ? await supabase.from("card_transactions").upsert(
            {
              user_id: userId,
              card_id: bill.data.card_id,
              amount: bill.data.amount,
              kind: "credit",
              merchant: "Bill paid",
              happened_at: new Date().toISOString(),
              source_id: sourceId,
            },
            { onConflict: "user_id,source_id", ignoreDuplicates: true },
          )
        : { error: null }
      : await supabase
          .from("card_transactions")
          .delete()
          .eq("user_id", userId)
          .eq("source_id", sourceId);
    // 42501: the hosted database doesn't have the bill-paid rule yet
    // (20261214090000_bill_paid_credit). Mark paid as before, without the credit.
    if (credit.error && credit.error.code !== "42501") {
      // Keep the bill and the outstanding in step: put the tick back.
      await supabase
        .from("card_bills")
        .update({ paid: !v.paid })
        .eq("id", v.id)
        .eq("user_id", userId);
      throw new Error("Could not update the card's outstanding. Try again.");
    }
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function deleteBill(id: string): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("card_bills")
      .delete()
      .eq("id", z.string().uuid().parse(id))
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Change only a personal reminder, preserving issuer terms. */
export async function saveCardStrategy(input: {
  cardId: string;
  strategy: { useFor: string; remember: string };
}): Promise<Result> {
  try {
    const v = z
      .object({ cardId: z.string().uuid(), strategy: cardStrategySchema })
      .parse(input);
    const { supabase, userId } = await session();
    const row = await supabase
      .from("credit_cards")
      .select("feature_details")
      .eq("id", v.cardId)
      .eq("user_id", userId)
      .single();
    if (row.error) throw new Error("Card not found.");
    const previous = row.data.feature_details;
    const base =
      previous && typeof previous === "object" && !Array.isArray(previous)
        ? previous
        : {
            ...emptyBenefits(),
            version: 1,
            reviewedAt: new Date().toISOString(),
          };
    let query = supabase
      .from("credit_cards")
      .update({ feature_details: { ...base, strategy: v.strategy } as Json })
      .eq("id", v.cardId)
      .eq("user_id", userId);
    query =
      previous === null
        ? query.is("feature_details", null)
        : query.eq("feature_details", JSON.stringify(previous));
    const res = await query.select("id").single();
    if (res.error)
      throw new Error("The card changed while saving. Refresh and try again.");
    return done(v.cardId);
  } catch (e) {
    return fail(e);
  }
}

/** Total outstanding you typed from the card app; null clears it. */
export async function saveOutstanding(input: {
  cardId: string;
  amount: number | null;
}): Promise<Result> {
  try {
    const v = z
      .object({ cardId: z.string().uuid(), amount: money.nullable() })
      .parse(input);
    const { supabase, userId } = await session();
    // Spends from alert emails after this moment are added on top.
    const row =
      v.amount === null
        ? { outstanding: 0, outstanding_on: null, outstanding_at: null }
        : {
            outstanding: v.amount,
            outstanding_on: todayIST(),
            outstanding_at: new Date().toISOString(),
          };
    const save = (r: typeof row | Omit<typeof row, "outstanding_at">) =>
      supabase
        .from("credit_cards")
        .update(r)
        .eq("id", v.cardId)
        .eq("user_id", userId)
        .select("id")
        .single();
    let res = await save(row);
    // Before the email spends migration reaches the hosted database.
    if (res.error?.code === "42703") {
      res = await save({
        outstanding: row.outstanding,
        outstanding_on: row.outstanding_on,
      });
    }
    if (res.error) throw new Error("Couldn't save. Try again.");
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Takes a spend that came from an alert email off the card. */
export async function deleteCardTransaction(id: string): Promise<Result> {
  try {
    const v = z.string().uuid().parse(id);
    const { supabase, userId } = await session();
    const res = await supabase
      .from("card_transactions")
      .delete()
      .eq("id", v)
      .eq("user_id", userId)
      .select("id")
      .single();
    if (res.error) throw new Error("Couldn't remove it. Try again.");
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Saves a card's cashback buckets (rates, monthly caps, which spends count). */
export async function saveCashback(input: {
  cardId: string;
  buckets: CashbackBucket[];
}): Promise<Result> {
  try {
    const v = z
      .object({ cardId: z.string().uuid(), buckets: cashbackSchema })
      .parse(input);
    const { supabase, userId } = await session();
    const res = await supabase
      .from("credit_cards")
      .update({ cashback: v.buckets as unknown as Json })
      .eq("id", v.cardId)
      .eq("user_id", userId)
      .select("id")
      .single();
    if (res.error) {
      if (res.error.code === "42703")
        throw new Error("Cashback needs a database update first.");
      throw new Error("Couldn't save. Try again.");
    }
    return done(v.cardId);
  } catch (e) {
    return fail(e);
  }
}

/** Moves a spend to another cashback bucket; null sorts it by the card's rules. */
export async function setSpendBucket(input: {
  id: string;
  bucket: string | null;
}): Promise<Result> {
  try {
    const v = z
      .object({
        id: z.string().uuid(),
        bucket: z
          .string()
          .regex(/^[a-z0-9_-]{1,40}$/)
          .nullable(),
      })
      .parse(input);
    const { supabase, userId } = await session();
    const res = await supabase
      .from("card_transactions")
      .update({ bucket: v.bucket })
      .eq("id", v.id)
      .eq("user_id", userId)
      .select("id")
      .single();
    if (res.error) throw new Error("Couldn't move it. Try again.");
    return done();
  } catch (e) {
    return fail(e);
  }
}
