"use server";

import {
  benefitDraftSchema,
  readCardBenefits,
  emptyBenefits,
} from "@/lib/card-benefits";
import { cardStrategySchema } from "@/lib/card-strategy";
import type { Json } from "@/lib/supabase/database.types";
import { todayIST } from "@/lib/dates";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SPEND_CATEGORY_KEYS } from "@/lib/card-advisor";
import { createClient } from "@/lib/supabase/server";
import { CARD_COLOR_KEYS, type CardColor } from "@/lib/card-colors";
import { LOUNGE_KINDS, LOUNGE_PERIODS } from "@/lib/card-lounges";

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
    const { error } = await supabase
      .from("card_bills")
      .update({ paid: v.paid })
      .eq("id", v.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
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

/** A confirmed visit log, not an automatic bank feed or eligibility check. */
export async function logLoungeVisit(input: {
  cardId: string;
  ruleId: string;
  date: string;
  visits: number;
}): Promise<Result> {
  try {
    const v = z
      .object({
        cardId: z.string().uuid(),
        ruleId: z.string().min(1).max(80),
        date: z.string().date(),
        visits: z.number().int().min(1).max(99),
      })
      .parse(input);
    if (v.date > todayIST()) throw new Error("Use today or a past visit date.");
    const { supabase, userId } = await session();
    const card = await supabase
      .from("credit_cards")
      .select("feature_details")
      .eq("id", v.cardId)
      .eq("user_id", userId)
      .single();
    if (card.error) throw new Error("Card not found.");
    const b = readCardBenefits(card.data.feature_details);
    if (!b?.lounges.some((r) => r.id === v.ruleId))
      throw new Error("Review this lounge benefit first.");
    const res = await supabase.from("card_lounge_visits").insert({
      user_id: userId,
      card_id: v.cardId,
      rule_id: v.ruleId,
      visited_on: v.date,
      visits: v.visits,
    });
    if (res.error) throw new Error(res.error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}
export async function deleteLoungeVisit(id: string): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const res = await supabase
      .from("card_lounge_visits")
      .delete()
      .eq("id", z.string().uuid().parse(id))
      .eq("user_id", userId)
      .select("id")
      .single();
    if (res.error) throw new Error("Couldn't remove the visit. Try again.");
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Change only a personal reminder, preserving issuer terms and lounge IDs. */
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

/** One lounge visit (or more), domestic or international. */
export async function logLounge(input: {
  cardId: string;
  kind: string;
  date: string;
  visits: number;
}): Promise<Result> {
  try {
    const v = z
      .object({
        cardId: z.string().uuid(),
        kind: z.enum(LOUNGE_KINDS),
        date: z.string().date(),
        visits: z.number().int().min(1).max(99),
      })
      .parse(input);
    if (v.date > todayIST()) throw new Error("Use today or a past visit date.");
    const { supabase, userId } = await session();
    const res = await supabase.from("card_lounge_visits").insert({
      user_id: userId,
      card_id: v.cardId,
      rule_id: v.kind,
      visited_on: v.date,
      visits: v.visits,
    });
    if (res.error) throw new Error("Couldn't save the visit. Try again.");
    return done();
  } catch (e) {
    return fail(e);
  }
}

const allowance = z
  .object({
    count: z.number().int().min(1, "add how many").max(99),
    per: z.enum(LOUNGE_PERIODS),
  })
  .nullable();

/** Free visits by type. Both null with `none` false: not added. */
export async function saveLoungeAllowances(input: {
  cardId: string;
  none: boolean;
  domestic: { count: number; per: string } | null;
  international: { count: number; per: string } | null;
}): Promise<Result> {
  try {
    const v = z
      .object({
        cardId: z.string().uuid(),
        none: z.boolean(),
        domestic: allowance,
        international: allowance,
      })
      .parse(input);
    const value = v.none
      ? {}
      : v.domestic || v.international
        ? {
            ...(v.domestic ? { domestic: v.domestic } : {}),
            ...(v.international ? { international: v.international } : {}),
          }
        : null;
    const { supabase, userId } = await session();
    const res = await supabase
      .from("credit_cards")
      .update({ lounge_allowances: value })
      .eq("id", v.cardId)
      .eq("user_id", userId)
      .select("id")
      .single();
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

/**
 * What the bank says you've spent this card year, read on a day. Milestones
 * then count from it. `amount: null` goes back to adding up bills.
 */
export async function saveBankSpent(input: {
  cardId: string;
  amount: number | null;
  on: string | null;
}): Promise<Result> {
  try {
    const v = z
      .object({
        cardId: z.string().uuid(),
        amount: z
          .number()
          .int("Use whole rupees.")
          .min(0)
          .max(100_000_000_000)
          .nullable(),
        on: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date.")
          .nullable(),
      })
      .parse(input);
    if (v.amount !== null && !v.on) throw new Error("Pick the date.");
    if (v.on && v.on > todayIST())
      throw new Error("The date can't be in the future.");
    const { supabase, userId } = await session();
    const { data, error } = await supabase
      .from("credit_cards")
      .update({
        bank_spent: v.amount,
        bank_spent_on: v.amount === null ? null : v.on,
      })
      .eq("id", v.cardId)
      .eq("user_id", userId)
      .select("id");
    if (error || !data?.length) throw new Error("Couldn't save. Try again.");
    return done();
  } catch (e) {
    return fail(e);
  }
}
