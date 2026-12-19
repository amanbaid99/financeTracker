"use server";

import { schedulePortfolioReview } from "@/lib/portfolio-review/service";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readHoldingPlanning } from "@/lib/hybrid-settings";
import type { Json } from "@/lib/supabase/database.types";
import { investedAfterWithdrawal } from "@/lib/withdrawal";
import { FUND_CATEGORIES, KINDS } from "@/lib/instruments";
import { createClient } from "@/lib/supabase/server";
import { freePercent } from "@/lib/tracker";
import { userMayPay } from "@/lib/ai/budget";
import { aiCategories, aiSettings } from "./ai-categories";
import {
  applyAiCategories,
  buildReview,
  parsedStatementSchema,
  type ExistingInvestment,
  type ParsedStatement,
  type ReviewRow,
} from "./review";

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, userId: data.user.id };
}

export type PrepareResult =
  | {
      ok: true;
      source: string;
      detailed: boolean;
      statementDate: string | null;
      warnings: string[];
      rows: ReviewRow[];
      goals: { id: string; name: string }[];
      /** The user's investments, for "this is…" choices. */
      investments: {
        id: string;
        name: string;
        isFund: boolean;
        value: number;
        sip: number;
        category: string | null;
        invested: number | null;
      }[];
    }
  | { ok: false; error: string };

/** Matches a read statement to the user's investments and settles categories. */
export async function prepareImport(
  input: ParsedStatement,
): Promise<PrepareResult> {
  const parsed = parsedStatementSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "The statement came back in an unexpected shape. Try again.",
    };
  const statement = parsed.data;
  const { supabase } = await session();
  const [holdings, goals] = await Promise.all([
    supabase
      .from("holdings")
      .select(
        "id, kind, name, category, current_value, monthly_sip, expected_return_pct, isin, invested",
      ),
    supabase.from("goals").select("id, name").order("created_at"),
  ]);
  if (holdings.error || goals.error)
    return { ok: false, error: "Couldn't load your investments. Try again." };
  const existing: ExistingInvestment[] = holdings.data.map((h) => ({
    id: h.id,
    kind: h.kind,
    name: h.name,
    category: h.category,
    value: h.current_value,
    monthlySip: h.monthly_sip ?? 0,
    returnPct:
      h.expected_return_pct === null ? null : Number(h.expected_return_pct),
    isin: h.isin,
    invested: h.invested,
  }));

  let rows = buildReview(statement, existing);
  if (!rows.length)
    return {
      ok: false,
      error:
        "No active holdings or matching redeemed holdings were found in this statement.",
    };
  const unplaced = rows.filter((r) => !r.category);
  const settings = aiSettings();
  const verdicts = await aiCategories(
    unplaced.map((r) => r.name),
    settings,
    undefined,
    {
      userMayPay: settings ? await userMayPay(supabase, settings) : false,
    },
  );
  const settled = new Map<string, NonNullable<(typeof verdicts)[number]>>();
  unplaced.forEach((r, i) => {
    const v = verdicts[i];
    if (v) settled.set(r.key, v);
  });
  rows = applyAiCategories(rows, settled);

  return {
    ok: true,
    source: statement.source,
    detailed: statement.detailed,
    statementDate: statement.statementDate,
    warnings: statement.warnings,
    rows,
    goals: goals.data,
    investments: existing.map((e) => ({
      id: e.id,
      name: e.name?.trim() || "Unnamed investment",
      isFund: e.kind === "mutual_fund",
      value: e.value,
      sip: e.monthlySip,
      category: e.category,
      invested: e.invested ?? null,
    })),
  };
}

const fundValues = new Set(FUND_CATEGORIES.map((c) => c.value));
const money = z.number().int().min(0).max(1e13);

const choiceSchema = z
  .object({
    action: z.enum(["update", "add", "skip"]),
    investmentId: z.string().uuid().nullable(),
    name: z.string().trim().min(1).max(200),
    isin: z.string().max(40).nullable(),
    kind: z.enum(KINDS),
    category: z.string().max(40).nullable(),
    value: money,
    valuationDate: z.iso.date().nullable().optional(),
    invested: money.nullable().optional(),
    units: z.number().finite().nonnegative().max(1e12).nullable().optional(),
    sip: money.nullable(),
    goalId: z.string().uuid().nullable(),
    /** The value dropped and the person says they took money out. */
    withdrew: z.boolean().optional(),
  })
  .superRefine((c, ctx) => {
    if (c.action === "update" && !c.investmentId)
      ctx.addIssue({ code: "custom", message: "pick which investment" });
    if (
      c.action !== "skip" &&
      c.kind === "mutual_fund" &&
      !(c.category && fundValues.has(c.category))
    ) {
      ctx.addIssue({
        code: "custom",
        message: `pick what kind of fund “${c.name}” is`,
      });
    }
  });

export type ImportChoice = z.input<typeof choiceSchema>;

/** Saves the reviewed rows: updates matched investments, adds new ones, links goals. */
export async function applyImport(
  choices: ImportChoice[],
): Promise<
  { ok: true; updated: number; added: number } | { ok: false; error: string }
> {
  const parsed = z.array(choiceSchema).max(300).safeParse(choices);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: first?.message
        ? `Please ${first.message}.`
        : "Check your choices and try again.",
    };
  }
  const { supabase, userId } = await session();
  const links = await supabase
    .from("goal_allocations")
    .select("goal_id, holding_id, percent");
  if (links.error) return { ok: false, error: links.error.message };
  const details = await supabase
    .from("holdings")
    .select("id,planning_details")
    .eq("user_id", userId);
  if (details.error)
    return {
      ok: false,
      error: "Could not load holding details. Reload before importing.",
    };
  const current = links.data.map((l) => ({
    goalId: l.goal_id,
    investmentId: l.holding_id,
    percent: Number(l.percent),
  }));
  const now = new Date().toISOString();
  let updated = 0;
  let added = 0;

  try {
    for (const c of parsed.data) {
      if (c.action === "skip") continue;
      const category =
        c.kind === "mutual_fund"
          ? c.category
          : c.kind === "stock"
            ? "direct_equity"
            : (c.category ?? c.kind);
      let id: string;
      if (c.action === "update") {
        const patch: {
          current_value: number;
          isin: string | null;
          updated_at: string;
          planning_details?: Json;
          monthly_sip?: number | null;
          category?: string | null;
          invested?: number;
          units?: number;
        } = {
          current_value: c.value,
          isin: c.isin,
          updated_at: now,
          planning_details: {
            ...readHoldingPlanning(
              details.data.find((h) => h.id === c.investmentId)
                ?.planning_details,
            ),
            valuationDate: c.valuationDate ?? null,
          },
        };
        if (c.units != null) patch.units = c.units;
        if (c.invested != null) patch.invested = c.invested;
        else if (c.withdrew) {
          // No amount invested on the statement: lower ours by the share taken out.
          const { data: h } = await supabase
            .from("holdings")
            .select("current_value, invested")
            .eq("id", c.investmentId!)
            .single();
          if (h?.invested != null)
            patch.invested = investedAfterWithdrawal(
              Number(h.invested),
              Number(h.current_value),
              c.value,
            );
        }
        if (c.sip !== null) patch.monthly_sip = c.sip || null;
        if (c.kind === "mutual_fund") patch.category = category;
        const res = await supabase
          .from("holdings")
          .update(patch)
          .eq("id", c.investmentId!)
          .eq("user_id", userId)
          .select("id")
          .single();
        if (res.error) throw new Error(res.error.message);
        id = res.data.id;
        updated++;
      } else {
        const res = await supabase
          .from("holdings")
          .insert({
            user_id: userId,
            kind: c.kind,
            name: c.name.slice(0, 80),
            category,
            current_value: c.value,
            monthly_sip: c.sip || null,
            invested: c.invested ?? null,
            units: c.units ?? null,
            isin: c.isin,
            source: "cas",
            planning_details: { valuationDate: c.valuationDate ?? null },
          })
          .select("id")
          .single();
        if (res.error) throw new Error(res.error.message);
        id = res.data.id;
        added++;
      }
      if (
        c.goalId &&
        !current.some((l) => l.goalId === c.goalId && l.investmentId === id)
      ) {
        const free = freePercent(id, current);
        if (free >= 1) {
          const ins = await supabase.from("goal_allocations").insert({
            user_id: userId,
            goal_id: c.goalId,
            holding_id: id,
            percent: free,
          });
          if (ins.error) throw new Error(ins.error.message);
          current.push({ goalId: c.goalId, investmentId: id, percent: free });
        }
      }
    }
  } catch (e) {
    if (updated + added > 0)
      await schedulePortfolioReview(supabase, userId, "cas");
    revalidatePath("/", "layout");
    return {
      ok: false,
      error:
        e instanceof Error ? e.message : "Something went wrong while saving.",
    };
  }
  if (updated + added > 0) {
    // Keep successful import time separate from later manual holding edits.
    const { error } = await supabase
      .from("settings")
      .upsert(
        { user_id: userId, last_cas_import_at: now },
        { onConflict: "user_id" },
      );
    if (error) console.error("Could not record CAS import time:", error.code);
  }
  revalidatePath("/", "layout");
  if (updated + added > 0)
    await schedulePortfolioReview(supabase, userId, "cas");
  return { ok: true, updated, added };
}

/**
 * Closes the CAS from email that was reviewed (done) or waved away
 * (dismissed). Older ones still waiting are closed too: the newest statement
 * already holds their numbers.
 */
export async function closePendingStatement(
  id: string,
  status: "done" | "dismissed",
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!z.string().uuid().safeParse(id).success)
    return { ok: false, error: "That statement wasn't found." };
  const { supabase, userId } = await session();
  const row = await supabase
    .from("pending_statements")
    .select("received_at")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (row.error || !row.data)
    return { ok: false, error: "That statement wasn't found." };
  const { error } = await supabase
    .from("pending_statements")
    .update({ status })
    .eq("user_id", userId)
    .eq("status", "new")
    .lte("received_at", row.data.received_at);
  if (error) return { ok: false, error: "Couldn't update. Try again." };
  revalidatePath("/", "layout");
  return { ok: true };
}
