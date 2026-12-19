"use server";

import { schedulePortfolioReview } from "@/lib/portfolio-review/service";
import { revalidatePath } from "next/cache";
import { investedAfterWithdrawal } from "@/lib/withdrawal";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { priceUpdates } from "@/lib/prices";
import { NAV_SOURCE } from "@/lib/amfi-nav";
import { goalPlanningSchema, holdingPlanningSchema } from "./hybrid-settings";
import { addMonths, lastEmiOnOrBefore, todayIST } from "@/lib/dates";
import { GOAL_TYPES, type GoalType } from "@/lib/goal-types";
import { PRIVACY_VERSION } from "@/lib/legal";
import { categoryFor, FUND_CATEGORIES, KINDS } from "@/lib/instruments";
import { createClient } from "@/lib/supabase/server";
import {
  ACCENT_COOKIE,
  ACCENTS,
  THEME_COOKIE,
  THEME_COOKIE_OPTIONS,
  THEMES,
} from "@/lib/theme";

export type ActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

const money = z.number().int().min(0).max(1e13);
const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick a date");

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, userId: data.user.id };
}

function fail(e: unknown): ActionResult {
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

function done(id?: string): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true, id };
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

const goalTypes = GOAL_TYPES.map((t) => t.value) as [GoalType, ...GoalType[]];

const goalSchema = z
  .object({
    id: uuid.nullable().optional(),
    type: z.enum(goalTypes),
    name: z.string().trim().min(1, "name your goal").max(60),
    target: money,
    targetDate: isoDate.nullable(),
    inflationPct: z.number().min(0).max(20).nullable(),
    niceToHave: z.boolean().optional(),
    planningSettings: goalPlanningSchema.optional(),
    loan: z
      .object({
        outstanding: money.min(1, "add what you still owe"),
        emi: money.nullable(),
        ratePct: z.number().min(0).max(60),
        monthsLeft: z.number().int().min(1).max(600).nullable(),
        /** Day of the month the EMI is paid. */
        emiDay: z.number().int().min(1).max(31),
        /**
         * Set when entering the loan from its start: `outstanding` is the
         * original amount and `monthsLeft` the full tenure.
         */
        firstEmi: isoDate.nullable().optional(),
        foreclosurePct: z.number().min(0).max(20).nullable().optional(),
        foreclosureGst: z.boolean().optional(),
        /** Paid back without EMIs: a credit line, money you owe someone. */
        noEmi: z.boolean().optional(),
      })
      .nullable(),
    bills: z
      .array(
        z.object({
          name: z.string().trim().min(1, "name each payment").max(60),
          amount: money.min(1, "add each payment's amount"),
          everyMonths: z.number().int().min(0).max(60),
          nextDue: isoDate,
        }),
      )
      .max(50)
      .nullable()
      .optional(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "loan_payoff") {
      if (!v.loan)
        ctx.addIssue({
          code: "custom",
          path: ["loan"],
          message: "add the loan details",
        });
      else if (!v.loan.noEmi && !v.loan.emi && !v.loan.monthsLeft)
        ctx.addIssue({
          code: "custom",
          path: ["EMI"],
          message: "add the EMI or the months left",
        });
    } else if (v.type === "bills_fund") {
      // The target comes from the payments listed.
    } else if (v.type === "savings_fund") {
      // No target: just what goes in each month.
      if (!v.planningSettings?.fundMonthly)
        ctx.addIssue({
          code: "custom",
          path: ["fundMonthly"],
          message: "add how much goes in each month",
        });
    } else if (v.target < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["target"],
        message: "add a target amount",
      });
    }
  });

export async function saveGoal(
  input: z.input<typeof goalSchema>,
): Promise<ActionResult> {
  try {
    const v = goalSchema.parse(input);
    const { supabase, userId } = await session();
    const typed = v.type === "loan_payoff" ? v.loan : null;
    // No EMI: just what's owed, kept as typed (no interest, dates or tenure).
    const loan = typed?.noEmi
      ? {
          ...typed,
          emi: null,
          monthsLeft: null,
          ratePct: 0,
          firstEmi: null,
          foreclosurePct: null,
        }
      : typed;
    const fund = v.type === "savings_fund";
    const row = {
      name: v.name,
      ...(v.planningSettings ? { planning_settings: v.planningSettings } : {}),
      type: v.type,
      target_today: loan
        ? loan.outstanding
        : v.type === "bills_fund"
          ? (v.bills ?? []).reduce((t, b) => t + b.amount, 0) +
            (v.planningSettings?.emergencyReserve ?? 0)
          : fund
            ? 0
            : v.target,
      target_date: fund ? null : v.targetDate,
      inflation_rate: loan || fund ? null : v.inflationPct,
      loan_outstanding: loan?.outstanding ?? null,
      loan_emi: loan?.emi ?? null,
      loan_rate: loan?.ratePct ?? null,
      loan_months_left: loan?.monthsLeft ?? null,
      loan_foreclosure_pct: loan?.foreclosurePct ?? null,
      loan_foreclosure_gst: loan?.foreclosureGst ?? true,
      // From the start: the balance is the original amount just before the
      // first EMI. Otherwise it's what's owed after the latest EMI.
      loan_as_of: loan
        ? loan.noEmi
          ? todayIST()
          : loan.firstEmi
            ? addMonths(loan.firstEmi, -1)
            : lastEmiOnOrBefore(todayIST(), loan.emiDay)
        : null,
      loan_emi_day: loan?.emiDay ?? null,
      loan_first_emi: loan?.firstEmi ?? null,
      priority: v.planningSettings?.priorityLevel
        ? { high: 1, medium: 3, low: 5 }[v.planningSettings.priorityLevel]
        : v.niceToHave
          ? 4
          : 3,
    };
    const res = v.id
      ? await supabase
          .from("goals")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", userId)
          .select("id")
          .single()
      : await supabase
          .from("goals")
          .insert({ ...row, user_id: userId, saved_amount: 0 })
          .select("id")
          .single();
    if (res.error) throw new Error(res.error.message);
    const goalId = res.data.id;
    if (v.planningSettings?.completed) {
      const released = await supabase
        .from("goal_allocations")
        .delete()
        .eq("goal_id", goalId)
        .eq("user_id", userId);
      if (released.error) throw new Error(released.error.message);
    }
    if (loan) {
      // Keep the tracked loan in step with the goal's loan details.
      const loanRow = {
        ...(loan.firstEmi ? { principal: loan.outstanding } : {}),
        rate: loan.ratePct,
        emi: loan.emi ?? null,
        months_left: loan.monthsLeft ?? null,
        emi_day: loan.emiDay,
        first_emi: loan.firstEmi ?? null,
        outstanding: loan.outstanding,
        outstanding_as_of: loan.firstEmi ? row.loan_as_of! : todayIST(),
        balance_confirmed_on: loan.firstEmi ? null : todayIST(),
        foreclosure_pct: loan.foreclosurePct ?? null,
        foreclosure_gst: loan.foreclosureGst ?? true,
      };
      const { data: g, error: gErr } = await supabase
        .from("goals")
        .select("loan_id")
        .eq("id", goalId)
        .single();
      if (gErr) throw new Error(gErr.message);
      if (g.loan_id) {
        const { error } = await supabase
          .from("loans")
          .update(loanRow)
          .eq("id", g.loan_id)
          .eq("user_id", userId);
        if (error) throw new Error(error.message);
      } else {
        const { data: l, error } = await supabase
          .from("loans")
          .insert({ ...loanRow, user_id: userId, name: v.name.slice(0, 60) })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        const { error: linkErr } = await supabase
          .from("goals")
          .update({ loan_id: l.id })
          .eq("id", goalId);
        if (linkErr) throw new Error(linkErr.message);
      }
    }
    if (v.type === "bills_fund") {
      // Replace the payment list with what was sent.
      const del = await supabase
        .from("goal_bills")
        .delete()
        .eq("goal_id", goalId)
        .eq("user_id", userId);
      if (del.error) throw new Error(del.error.message);
      if (v.bills?.length) {
        const ins = await supabase.from("goal_bills").insert(
          v.bills.map((b) => ({
            user_id: userId,
            goal_id: goalId,
            name: b.name,
            amount: b.amount,
            every_months: b.everyMonths,
            next_due: b.nextDue,
          })),
        );
        if (ins.error) throw new Error(ins.error.message);
      }
    }
    return done(goalId);
  } catch (e) {
    return fail(e);
  }
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  try {
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("goals")
      .delete()
      .eq("id", uuid.parse(id))
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Investments
// ---------------------------------------------------------------------------

const fundValues = FUND_CATEGORIES.map((c) => c.value) as [string, ...string[]];

const investmentSchema = z.object({
  /** The goal this investment is being added to or edited from, if any. */
  goalId: uuid.nullable(),
  /** Existing investment to edit or link; null creates a new one. */
  investmentId: uuid.nullable(),
  kind: z.enum(KINDS),
  fundCategory: z.enum(fundValues).nullable(),
  name: z.string().trim().max(80).nullable(),
  value: money,
  monthlySip: money,
  returnPct: z.number().min(0).max(30).nullable(),
  planningDetails: holdingPlanningSchema.optional(),
  /** Amount put in, if the user knows it. */
  invested: money.nullable().optional(),
  /** Units held, so the value can follow the latest price. */
  units: z.number().finite().nonnegative().max(1e12).nullable().optional(),
  /** Fund or ETF identifier (12 characters, starting IN), for its price. */
  isin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^IN[A-Z0-9]{10}$/, "enter a 12-character ISIN starting with IN")
    .nullable()
    .optional(),
  /** Share of this investment for the goal, 1 to 100. */
  percent: z.number().min(1, "use at least 1%").max(100),
  /** Recorded from a money plan suggestion: its value comes out of the plan's savings. */
  fromPlan: z.boolean().optional(),
  /** Added to an existing fund from the plan: this much comes out of the plan's savings. */
  planUsed: money.optional(),
});

export async function saveInvestment(
  input: z.input<typeof investmentSchema>,
): Promise<ActionResult> {
  try {
    const v = investmentSchema.parse(input);
    const { supabase, userId } = await session();

    if (v.goalId && v.investmentId) {
      // An investment can be split across goals, but never past 100%.
      const { data, error } = await supabase
        .from("goal_allocations")
        .select("goal_id, percent")
        .eq("holding_id", v.investmentId);
      if (error) throw new Error(error.message);
      const used = (data ?? [])
        .filter((a) => a.goal_id !== v.goalId)
        .reduce((s, a) => s + Number(a.percent), 0);
      if (used + v.percent > 100.001) {
        return {
          ok: false,
          error: `Only ${Math.max(0, Math.round(100 - used))}% of this investment is free. The rest is used by other goals.`,
        };
      }
    }

    const row = {
      kind: v.kind,
      name: v.name || null,
      category: categoryFor(v.kind, v.fundCategory),
      current_value: v.value,
      monthly_sip: v.monthlySip || null,
      expected_return_pct: v.returnPct,
      ...(v.planningDetails ? { planning_details: v.planningDetails } : {}),
      ...(v.invested !== undefined ? { invested: v.invested } : {}),
      ...(v.units !== undefined ? { units: v.units } : {}),
      ...(v.isin !== undefined ? { isin: v.isin } : {}),
    };
    const res = v.investmentId
      ? await supabase
          .from("holdings")
          .update({ ...row, updated_at: new Date().toISOString() })
          .eq("id", v.investmentId)
          .eq("user_id", userId)
          .select("id")
          .single()
      : await supabase
          .from("holdings")
          .insert({ ...row, user_id: userId })
          .select("id")
          .single();
    if (res.error) throw new Error(res.error.message);
    const investmentId = res.data.id;

    if (v.goalId) {
      // Update an existing link in place: the database's 100% check would
      // otherwise count the old row too.
      const { data: updated, error: updError } = await supabase
        .from("goal_allocations")
        .update({ percent: v.percent })
        .eq("goal_id", v.goalId)
        .eq("holding_id", investmentId)
        .eq("user_id", userId)
        .select("id");
      if (updError) throw new Error(updError.message);
      if (!updated?.length) {
        const { error } = await supabase.from("goal_allocations").insert({
          user_id: userId,
          goal_id: v.goalId,
          holding_id: investmentId,
          percent: v.percent,
        });
        if (error) throw new Error(error.message);
      }
    }
    const used = v.planUsed ?? (v.fromPlan && !v.investmentId ? v.value : 0);
    if (used > 0) {
      const { data: p } = await supabase
        .from("profiles")
        .select("plan_lump_sum")
        .eq("user_id", userId)
        .single();
      if (p?.plan_lump_sum) {
        const { error } = await supabase
          .from("profiles")
          .update({ plan_lump_sum: Math.max(0, p.plan_lump_sum - used) })
          .eq("user_id", userId);
        if (error) throw new Error(error.message);
      }
    }
    await schedulePortfolioReview(supabase, userId, "holding");
    return done(investmentId);
  } catch (e) {
    return fail(e);
  }
}

const planSchema = z.object({ lump: money, monthly: money });

/** Saves what the user can put toward goals; null clears the plan. */
export async function savePlan(
  input: z.input<typeof planSchema> | null,
): Promise<ActionResult> {
  try {
    const v = input === null ? null : planSchema.parse(input);
    const { supabase, userId } = await session();
    if (v)
      return {
        ok: false,
        error:
          "Reload and review this amount in the SIP planner before confirming a new plan.",
      };
    const { error } = await supabase
      .from("profiles")
      .update({
        plan_lump_sum: null,
        plan_monthly: null,
        plan_sip_minimums: {},
      })
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Takes an investment off a goal; the investment itself stays. */
export async function removeFromGoal(input: {
  goalId: string;
  investmentId: string;
}): Promise<ActionResult> {
  try {
    const v = z.object({ goalId: uuid, investmentId: uuid }).parse(input);
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("goal_allocations")
      .delete()
      .eq("goal_id", v.goalId)
      .eq("holding_id", v.investmentId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

const valuesSchema = z
  .array(z.object({ id: uuid, value: money, withdrew: z.boolean().optional() }))
  .min(1)
  .max(200);

/** Saves new values for several investments at once. */
export async function updateValues(
  input: z.input<typeof valuesSchema>,
): Promise<ActionResult> {
  try {
    const rows = valuesSchema.parse(input);
    const { supabase, userId } = await session();
    const now = new Date().toISOString();
    for (const r of rows) {
      const patch: {
        current_value: number;
        updated_at: string;
        invested?: number;
      } = {
        current_value: r.value,
        updated_at: now,
      };
      if (r.withdrew) {
        // Money taken out: lower the amount invested by the same share.
        const { data: h } = await supabase
          .from("holdings")
          .select("current_value, invested")
          .eq("id", r.id)
          .single();
        if (h?.invested != null)
          patch.invested = investedAfterWithdrawal(
            Number(h.invested),
            Number(h.current_value),
            r.value,
          );
      }
      const { error } = await supabase
        .from("holdings")
        .update(patch)
        .eq("id", r.id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    }
    await schedulePortfolioReview(supabase, userId, "balance");
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function deleteInvestment(id: string): Promise<ActionResult> {
  try {
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("holdings")
      .delete()
      .eq("id", uuid.parse(id))
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    await schedulePortfolioReview(supabase, userId, "holding");
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Look, consent and account
// ---------------------------------------------------------------------------

const themeSchema = z.object({
  theme: z.enum(THEMES),
  accent: z.enum(ACCENTS),
});

export async function saveTheme(
  input: z.input<typeof themeSchema>,
): Promise<ActionResult> {
  try {
    const v = themeSchema.parse(input);
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("profiles")
      .update(v)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    const store = await cookies();
    store.set(THEME_COOKIE, v.theme, THEME_COOKIE_OPTIONS);
    store.set(ACCENT_COOKIE, v.accent, THEME_COOKIE_OPTIONS);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function acceptPrivacy(): Promise<ActionResult> {
  try {
    const { supabase, userId } = await session();
    const { error } = await supabase.from("consents").insert({
      user_id: userId,
      kind: "privacy_policy",
      version: PRIVACY_VERSION,
    });
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function deleteAccount(
  confirmation: string,
): Promise<ActionResult> {
  if (confirmation !== "DELETE")
    return { ok: false, error: "Type DELETE to confirm." };
  const { supabase } = await session();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { ok: false, error: error.message };
  await supabase.auth.signOut();
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Invites (admins only; the database functions enforce it)
// ---------------------------------------------------------------------------

export async function addInvite(input: {
  email: string;
  note?: string;
}): Promise<ActionResult> {
  try {
    const v = z
      .object({
        email: z
          .string()
          .trim()
          .toLowerCase()
          .email("enter a valid email")
          .max(254),
        note: z.string().trim().max(80).optional(),
      })
      .parse(input);
    const { supabase } = await session();
    const { error } = await supabase.rpc("add_invite", {
      p_email: v.email,
      p_note: v.note || undefined,
    });
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function removeInvite(email: string): Promise<ActionResult> {
  try {
    const { supabase } = await session();
    const { error } = await supabase.rpc("remove_invite", {
      p_email: z.string().email().parse(email),
    });
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// This month's plan steps: ticking one records it, Undo puts it back.
// ---------------------------------------------------------------------------

const planStepSchema = z.object({
  investmentId: uuid,
  addMonthly: money,
  addLump: money,
  goalIds: z.array(uuid).max(20),
});

/** What a step changed, so Undo can put it back exactly. */
export type PlanStepUndo = {
  investmentId: string;
  monthlySip: number | null;
  value: number;
  planLump: number | null;
  linkedGoalIds: string[];
};

export async function applyPlanStep(
  input: z.input<typeof planStepSchema>,
): Promise<{ ok: true; undo: PlanStepUndo } | { ok: false; error: string }> {
  try {
    const v = planStepSchema.parse(input);
    if (v.addMonthly === 0 && v.addLump === 0)
      return { ok: false, error: "Nothing to add." };
    const { supabase, userId } = await session();
    const { data: h, error } = await supabase
      .from("holdings")
      .select("monthly_sip, current_value")
      .eq("id", v.investmentId)
      .eq("user_id", userId)
      .single();
    if (error) throw new Error(error.message);
    const { data: p } = await supabase
      .from("profiles")
      .select("plan_lump_sum")
      .eq("user_id", userId)
      .single();

    const { error: upd } = await supabase
      .from("holdings")
      .update({
        monthly_sip: (h.monthly_sip ?? 0) + v.addMonthly || null,
        current_value: Number(h.current_value) + v.addLump,
        updated_at: new Date().toISOString(),
      })
      .eq("id", v.investmentId)
      .eq("user_id", userId);
    if (upd) throw new Error(upd.message);

    // A holding the plan picked because no goal used it yet: link it to the
    // goals it now pays for. Ones already linked are left as they are.
    const { data: existing, error: linkErr } = await supabase
      .from("goal_allocations")
      .select("goal_id, percent")
      .eq("holding_id", v.investmentId);
    if (linkErr) throw new Error(linkErr.message);
    const linkedGoalIds: string[] = [];
    const used = (existing ?? []).reduce((s, a) => s + Number(a.percent), 0);
    const missing = v.goalIds.filter(
      (g) => !(existing ?? []).some((a) => a.goal_id === g),
    );
    if (missing.length && used === 0) {
      const pct = Math.floor(100 / missing.length);
      const { error: insErr } = await supabase.from("goal_allocations").insert(
        missing.map((goalId) => ({
          user_id: userId,
          goal_id: goalId,
          holding_id: v.investmentId,
          percent: pct,
        })),
      );
      if (insErr) throw new Error(insErr.message);
      linkedGoalIds.push(...missing);
    }

    const planLump = p?.plan_lump_sum ?? null;
    if (v.addLump > 0 && planLump !== null) {
      await supabase
        .from("profiles")
        .update({ plan_lump_sum: Math.max(0, Number(planLump) - v.addLump) })
        .eq("user_id", userId);
    }
    await schedulePortfolioReview(supabase, userId, "holding");
    revalidatePath("/", "layout");
    return {
      ok: true,
      undo: {
        investmentId: v.investmentId,
        monthlySip: h.monthly_sip,
        value: Number(h.current_value),
        planLump: planLump === null ? null : Number(planLump),
        linkedGoalIds,
      },
    };
  } catch (e) {
    return fail(e) as { ok: false; error: string };
  }
}

const undoSchema = z.object({
  investmentId: uuid,
  monthlySip: money.nullable(),
  value: money,
  planLump: money.nullable(),
  linkedGoalIds: z.array(uuid).max(20),
});

export async function undoPlanStep(
  input: z.input<typeof undoSchema>,
): Promise<ActionResult> {
  try {
    const v = undoSchema.parse(input);
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("holdings")
      .update({
        monthly_sip: v.monthlySip,
        current_value: v.value,
        updated_at: new Date().toISOString(),
      })
      .eq("id", v.investmentId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    if (v.linkedGoalIds.length) {
      const { error: del } = await supabase
        .from("goal_allocations")
        .delete()
        .eq("holding_id", v.investmentId)
        .eq("user_id", userId)
        .in("goal_id", v.linkedGoalIds);
      if (del) throw new Error(del.message);
    }
    await supabase
      .from("profiles")
      .update({ plan_lump_sum: v.planLump })
      .eq("user_id", userId);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/**
 * The goal's money, chosen by you: each holding goes wholly to this goal and
 * leaves any other goal it was on. An empty list hands the goal back to the
 * automatic split.
 */
export async function setGoalHoldings(input: {
  goalId: string;
  holdingIds: string[];
}): Promise<ActionResult> {
  try {
    const v = z
      .object({ goalId: uuid, holdingIds: z.array(uuid).max(200) })
      .parse(input);
    const ids = [...new Set(v.holdingIds)];
    const { supabase, userId } = await session();
    const { data: goal, error: goalErr } = await supabase
      .from("goals")
      .select("id")
      .eq("id", v.goalId)
      .eq("user_id", userId)
      .maybeSingle();
    if (goalErr) throw new Error(goalErr.message);
    if (!goal) throw new Error("That goal no longer exists.");
    const mine = await supabase
      .from("goal_allocations")
      .delete()
      .eq("goal_id", v.goalId)
      .eq("user_id", userId);
    if (mine.error) throw new Error(mine.error.message);
    if (ids.length) {
      const moved = await supabase
        .from("goal_allocations")
        .delete()
        .in("holding_id", ids)
        .eq("user_id", userId);
      if (moved.error) throw new Error(moved.error.message);
      const { error } = await supabase.from("goal_allocations").insert(
        ids.map((holding_id) => ({
          user_id: userId,
          goal_id: v.goalId,
          holding_id,
          percent: 100,
        })),
      );
      if (error) throw new Error(error.message);
    }
    return done();
  } catch (e) {
    return fail(e);
  }
}

export type PriceResult =
  | {
      ok: true;
      /** New values to fill in, with the price's own date. Nothing is saved. */
      updates: { id: string; value: number; date: string }[];
      /** Funds with units and ISIN that had no price. */
      skipped: number;
    }
  | { ok: false; error: string };

/**
 * Today's values for funds from AMFI's daily NAV file: units × NAV, matched
 * by ISIN. Only reads; the Update sheet fills them in for the owner to Save.
 */
export async function latestPrices(): Promise<PriceResult> {
  try {
    const { supabase, userId } = await session();
    const { data, error } = await supabase
      .from("holdings")
      .select("id, kind, name, current_value, units, isin")
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    const holdings = (data ?? [])
      .filter((h) => h.isin && h.units != null && Number(h.units) > 0)
      .map((h) => ({
        id: h.id,
        name: h.name ?? "Holding",
        kind: h.kind,
        value: Number(h.current_value),
        units: Number(h.units),
        isin: h.isin,
      }));
    if (!holdings.length) return { ok: true, updates: [], skipped: 0 };
    const res = await fetch(process.env.AMFI_NAV_URL ?? NAV_SOURCE, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error("bad status");
    const { updates, skipped } = priceUpdates(holdings, await res.text());
    return {
      ok: true,
      updates: updates.map((u) => ({
        id: u.id,
        value: u.newValue,
        date: u.date,
      })),
      skipped: skipped.length,
    };
  } catch {
    return {
      ok: false,
      error: "Couldn't get today's prices. Try again in a bit.",
    };
  }
}
