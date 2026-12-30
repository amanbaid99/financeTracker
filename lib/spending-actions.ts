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

const paybackSchema = z.object({
  creditId: z.string().uuid(),
  /** The spend it paid back, or null for "no, it didn't". */
  spend: z
    .object({ source: z.enum(["card", "bank"]), id: z.string().uuid() })
    .nullable(),
});

/**
 * Your answer for money a friend sent (owner, 30 Dec 2026). Yes: the
 * credit paid back that spend, up to what's left of it, so that much
 * doesn't count as spent. No: it isn't suggested again. Checked against
 * your own rows, not the amounts the page sent.
 */
export async function answerPayback(input: unknown) {
  const parsed = paybackSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Something was missing. Try again." };
  const { creditId, spend } = parsed.data;
  const { supabase, user } = await requireUser();
  const fail = { ok: false as const, error: "Could not save. Try again." };
  const credit = await supabase
    .from("bank_transactions")
    .select("amount")
    .eq("id", creditId)
    .eq("user_id", user.id)
    .eq("kind", "credit")
    .maybeSingle();
  if (credit.error || !credit.data) return fail;
  let amount: number | null = null;
  if (spend) {
    const row =
      spend.source === "card"
        ? await supabase
            .from("card_transactions")
            .select("amount")
            .eq("id", spend.id)
            .eq("user_id", user.id)
            .maybeSingle()
        : await supabase
            .from("bank_transactions")
            .select("amount")
            .eq("id", spend.id)
            .eq("user_id", user.id)
            .eq("kind", "debit")
            .maybeSingle();
    if (row.error || !row.data) return fail;
    const [before, used, split] = await Promise.all([
      supabase
        .from("spend_paybacks")
        .select("amount")
        .eq("user_id", user.id)
        .eq("spend_source", spend.source)
        .eq("spend_id", spend.id),
      supabase
        .from("spend_paybacks")
        .select("amount")
        .eq("user_id", user.id)
        .eq("credit_id", creditId),
      supabase
        .from("spend_splits")
        .select("your_share,loan_id")
        .eq("user_id", user.id)
        .eq("spend_source", spend.source)
        .eq("spend_id", spend.id)
        .maybeSingle(),
    ]);
    if (before.error || used.error || split.error) return fail;
    const sum = (rows: { amount: number | null }[] | null) =>
      (rows ?? []).reduce((t, p) => t + (p.amount ?? 0), 0);
    // A split is owed only the rest; one toward a loan isn't owed at all.
    const owed = split.data
      ? split.data.loan_id
        ? 0
        : row.data.amount - split.data.your_share
      : row.data.amount;
    const left = owed - sum(before.data);
    if (left <= 0)
      return { ok: false as const, error: "That spend is already paid back." };
    const creditLeft = credit.data.amount - sum(used.data);
    if (creditLeft <= 0)
      return { ok: false as const, error: "That money is already used." };
    amount = Math.min(creditLeft, left);
  }
  const { error } = await supabase.from("spend_paybacks").insert({
    user_id: user.id,
    credit_id: creditId,
    spend_source: spend?.source ?? null,
    spend_id: spend?.id ?? null,
    amount,
  });
  if (error) return fail;
  revalidatePath("/cards/spends");
  return { ok: true as const };
}

/**
 * Undo your answer for a credit: for one spend it paid back, or all of it.
 * It can be suggested again.
 */
export async function undoPayback(input: unknown) {
  const parsed = z
    .object({
      creditId: z.string().uuid(),
      spendId: z.string().uuid().optional(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Something was missing. Try again." };
  const { supabase, user } = await requireUser();
  let q = supabase
    .from("spend_paybacks")
    .delete()
    .eq("user_id", user.id)
    .eq("credit_id", parsed.data.creditId);
  if (parsed.data.spendId) q = q.eq("spend_id", parsed.data.spendId);
  const { error } = await q;
  if (error) return { ok: false as const, error: "Could not undo. Try again." };
  revalidatePath("/cards/spends");
  return { ok: true as const };
}

const manySchema = z.object({
  spends: z
    .array(
      z.object({ source: z.enum(["card", "bank"]), id: z.string().uuid() }),
    )
    .min(1)
    .max(100),
  category: z.enum(CATEGORIES),
});

/**
 * Put several spends in one category at once, each for itself only (owner,
 * 31 Dec 2026: spends that went toward a loan from a person, left out of
 * Personal in one tap).
 */
export async function setSpendsCategory(input: unknown) {
  const parsed = manySchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Something was missing. Try again." };
  const { spends, category } = parsed.data;
  const { supabase, user } = await requireUser();
  for (const source of ["card", "bank"] as const) {
    const ids = spends.filter((s) => s.source === source).map((s) => s.id);
    if (!ids.length) continue;
    const { error } = await supabase
      .from(source === "card" ? "card_transactions" : "bank_transactions")
      .update({ category })
      .in("id", ids)
      .eq("user_id", user.id);
    if (error)
      return { ok: false as const, error: "Could not save. Try again." };
  }
  revalidatePath("/cards/spends");
  return { ok: true as const };
}

const splitSchema = z.object({
  source: z.enum(["card", "bank"]),
  id: z.string().uuid(),
  /** Your share; null removes the split. */
  share: z.number().int().min(0).nullable(),
  who: z.string().trim().max(60).nullable().optional(),
  loanId: z.string().uuid().nullable().optional(),
});

/**
 * Split a spend (owner, 31 Dec 2026): only your share counts. The rest is
 * owed by someone (who, optional) or went toward a loan from a person.
 * A null share removes the split.
 */
export async function saveSplit(input: unknown) {
  const parsed = splitSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Check your share and try again." };
  const { source, id, share, who, loanId } = parsed.data;
  const { supabase, user } = await requireUser();
  const fail = { ok: false as const, error: "Could not save. Try again." };
  if (share === null) {
    const { error } = await supabase
      .from("spend_splits")
      .delete()
      .eq("user_id", user.id)
      .eq("spend_source", source)
      .eq("spend_id", id);
    if (error) return fail;
  } else {
    const row =
      source === "card"
        ? await supabase
            .from("card_transactions")
            .select("amount")
            .eq("id", id)
            .eq("user_id", user.id)
            .maybeSingle()
        : await supabase
            .from("bank_transactions")
            .select("amount")
            .eq("id", id)
            .eq("user_id", user.id)
            .maybeSingle();
    if (row.error || !row.data) return fail;
    if (share >= row.data.amount)
      return {
        ok: false as const,
        error: "Your share has to be less than the spend.",
      };
    const { error } = await supabase.from("spend_splits").upsert(
      {
        user_id: user.id,
        spend_source: source,
        spend_id: id,
        your_share: share,
        who: loanId ? null : who || null,
        loan_id: loanId ?? null,
      },
      { onConflict: "user_id,spend_source,spend_id" },
    );
    if (error) return fail;
  }
  revalidatePath("/cards/spends");
  return { ok: true as const };
}
