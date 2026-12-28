"use server";

import { todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/format";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  afterPayment,
  LOAN_TYPES,
  loanView,
  type Loan,
  type LoanType,
} from "@/lib/loans";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true; id?: string } | { ok: false; error: string };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, userId: data.user.id };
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
  // Loans show on Credit and feed pay-off goals.
  revalidatePath("/", "layout");
  return { ok: true, id };
}

const money = z.number().int().min(0).max(1e11);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick a date");
const uuid = z.string().uuid();
const types = LOAN_TYPES.map((t) => t.value) as [LoanType, ...LoanType[]];

const loanSchema = z
  .object({
    id: uuid.optional(),
    name: z.string().trim().min(1, "add a name").max(60),
    type: z.enum(types),
    cardId: uuid.nullable(),
    principal: money.nullable(),
    takenOn: isoDate.nullable(),
    ratePct: z.number().min(0).max(60),
    emi: money.nullable(),
    totalEmis: z.number().int().min(1).max(600).nullable(),
    emiDay: z.number().int().min(1).max(31),
    billDay: z.number().int().min(1).max(31).nullable(),
    outstanding: money,
    asOf: isoDate,
    foreclosurePct: z.number().min(0).max(20).nullable(),
    foreclosureGst: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.emi)
      ctx.addIssue({ code: "custom", path: ["EMI"], message: "add the EMI" });
  });

export async function saveLoan(
  input: z.input<typeof loanSchema>,
): Promise<Result> {
  try {
    const v = loanSchema.parse(input);
    const { supabase, userId } = await session();
    const row = {
      name: v.name,
      type: v.type,
      card_id: v.type === "card" ? v.cardId : null,
      principal: v.principal,
      taken_on: v.takenOn,
      rate: v.ratePct,
      emi: v.emi,
      total_emis: v.totalEmis,
      emi_day: v.emiDay,
      bill_day: v.type === "card" ? v.billDay : null,
      outstanding: v.outstanding,
      outstanding_as_of: v.asOf,
      foreclosure_pct: v.foreclosurePct,
      foreclosure_gst: v.foreclosureGst,
    };
    const res = v.id
      ? await supabase
          .from("loans")
          .update(row)
          .eq("id", v.id)
          .eq("user_id", userId)
          .select("id")
          .single()
      : await supabase
          .from("loans")
          .insert({ ...row, user_id: userId })
          .select("id")
          .single();
    if (res.error) throw new Error(res.error.message);
    return done(res.data.id);
  } catch (e) {
    return fail(e);
  }
}

export async function deleteLoan(id: string): Promise<Result> {
  try {
    const loanId = uuid.parse(id);
    const { supabase, userId } = await session();
    const { error } = await supabase
      .from("loans")
      .delete()
      .eq("id", loanId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

const paySchema = z.object({ loanId: uuid, dueDate: isoDate });

async function loadLoan(
  supabase: Awaited<ReturnType<typeof session>>["supabase"],
  id: string,
): Promise<Loan> {
  const { data: l, error } = await supabase
    .from("loans")
    .select(
      "id, name, type, card_id, principal, taken_on, rate, emi, months_left, total_emis, emi_day, bill_day, first_emi, outstanding, outstanding_as_of, foreclosure_pct, foreclosure_gst, in_overall, close_by",
    )
    .eq("id", id)
    .single();
  if (error) throw new Error(error.message);
  return {
    id: l.id,
    name: l.name,
    type: l.type as LoanType,
    cardId: l.card_id,
    principal: l.principal,
    takenOn: l.taken_on,
    ratePct: Number(l.rate),
    emi: l.emi,
    monthsLeft: l.months_left,
    totalEmis: l.total_emis,
    emiDay: l.emi_day,
    billDay: l.bill_day,
    firstEmi: l.first_emi,
    outstanding: l.outstanding,
    asOf: l.outstanding_as_of,
    foreclosurePct:
      l.foreclosure_pct === null ? null : Number(l.foreclosure_pct),
    foreclosureGst: l.foreclosure_gst,
    inOverall: l.in_overall,
    closeBy: l.close_by,
    payments: [],
    goal: null,
  };
}

/** Marks one EMI paid: records it and takes it off what's owed. */
export async function markEmiPaid(
  input: z.input<typeof paySchema>,
): Promise<Result> {
  try {
    const v = paySchema.parse(input);
    if (todayIST() < `${v.dueDate.slice(0, 7)}-01`)
      return {
        ok: false,
        error: "You can mark this EMI paid from the 1st of the month it's due.",
      };
    const { supabase, userId } = await session();
    const loan = await loadLoan(supabase, v.loanId);
    const after = afterPayment(loan, v.dueDate);
    const { error: payErr } = await supabase.from("loan_payments").insert({
      user_id: userId,
      loan_id: loan.id,
      due_date: v.dueDate,
      amount: loan.emi ?? 0,
      prev_outstanding: loan.outstanding,
      prev_as_of: loan.asOf,
    });
    if (payErr)
      throw new Error(
        payErr.code === "23505"
          ? "That EMI is already marked paid."
          : payErr.message,
      );
    const { error } = await supabase
      .from("loans")
      .update({
        outstanding: after.outstanding,
        outstanding_as_of: after.asOf,
        balance_confirmed_on: null,
      })
      .eq("id", loan.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Undoes a payment: what's owed goes back to what it was before. */
export async function undoEmiPaid(
  input: z.input<typeof paySchema>,
): Promise<Result> {
  try {
    const v = paySchema.parse(input);
    const { supabase, userId } = await session();
    // Only the latest payment can be undone: earlier ones are built on.
    const { data: p, error } = await supabase
      .from("loan_payments")
      .select("id, due_date, prev_outstanding, prev_as_of")
      .eq("loan_id", v.loanId)
      .eq("kind", "emi")
      .order("due_date", { ascending: false })
      .limit(1)
      .single();
    if (error) throw new Error(error.message);
    if (p.due_date !== v.dueDate)
      return { ok: false, error: "Undo the latest payment first." };
    const { error: upd } = await supabase
      .from("loans")
      .update({
        outstanding: p.prev_outstanding,
        outstanding_as_of: p.prev_as_of,
        balance_confirmed_on: null,
      })
      .eq("id", v.loanId)
      .eq("user_id", userId);
    if (upd) throw new Error(upd.message);
    const { error: del } = await supabase
      .from("loan_payments")
      .delete()
      .eq("id", p.id)
      .eq("user_id", userId);
    if (del) throw new Error(del.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

const repaymentSchema = z.object({
  loanId: uuid,
  amount: z.number().int().min(1, "add an amount").max(1e11),
  date: isoDate,
  note: z.string().trim().max(200).nullable(),
  /** A prepayment on a loan with an EMI (owner, 28 Dec 2026). */
  prepay: z.boolean().optional(),
});

/**
 * Logs a payment on a loan with no EMI (money owed to someone, a credit
 * line): any amount on any day, with an optional note. It comes off what's
 * owed. Only after the owner presses Log payment.
 */
export async function logRepayment(
  input: z.input<typeof repaymentSchema>,
): Promise<Result> {
  try {
    const v = repaymentSchema.parse(input);
    if (v.date > todayIST())
      return { ok: false, error: "Pick today or an earlier day." };
    const { supabase, userId } = await session();
    const loan = await loadLoan(supabase, v.loanId);
    if (loan.emi && loan.emi > 0 && !v.prepay)
      return {
        ok: false,
        error: "This loan has an EMI. Mark EMIs paid instead.",
      };
    // A prepayment comes off the balance on that day, after the EMIs due
    // by then; a payment on a loan with no EMI off what's saved.
    const owed = v.prepay
      ? Math.max(0, Math.round(loanView(loan, v.date).state.balance))
      : loan.outstanding;
    if (v.amount > owed)
      return {
        ok: false,
        error: `That's more than you owe (${formatINR(owed)}).`,
      };
    const { error: payErr } = await supabase.from("loan_payments").insert({
      user_id: userId,
      loan_id: loan.id,
      kind: "repayment",
      due_date: v.date,
      paid_on: v.date,
      amount: v.amount,
      note: v.note || null,
      prev_outstanding: loan.outstanding,
      prev_as_of: loan.asOf,
    });
    if (payErr) throw new Error(payErr.message);
    const { error } = await supabase
      .from("loans")
      .update({
        outstanding: owed - v.amount,
        outstanding_as_of: v.prepay || v.date > loan.asOf ? v.date : loan.asOf,
      })
      .eq("id", loan.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

const repaymentEditSchema = z.object({
  id: uuid,
  amount: z.number().int().min(1, "add an amount").max(1e11),
  date: isoDate,
  note: z.string().trim().max(200).nullable(),
});

/**
 * Changes a logged payment (amount, day, note). What's owed moves by the
 * difference. Only after the owner presses Save changes.
 */
export async function editRepayment(
  input: z.input<typeof repaymentEditSchema>,
): Promise<Result> {
  try {
    const v = repaymentEditSchema.parse(input);
    if (v.date > todayIST())
      return { ok: false, error: "Pick today or an earlier day." };
    const { supabase, userId } = await session();
    const { data: p, error } = await supabase
      .from("loan_payments")
      .select("id, loan_id, amount")
      .eq("id", v.id)
      .eq("user_id", userId)
      .eq("kind", "repayment")
      .single();
    if (error) throw new Error("Could not find that payment.");
    const loan = await loadLoan(supabase, p.loan_id);
    const owedBefore = loan.outstanding + p.amount;
    if (v.amount > owedBefore)
      return {
        ok: false,
        error: `That's more than you owe (${formatINR(owedBefore)}).`,
      };
    const { error: payErr } = await supabase
      .from("loan_payments")
      .update({
        amount: v.amount,
        due_date: v.date,
        paid_on: v.date,
        note: v.note || null,
      })
      .eq("id", p.id)
      .eq("user_id", userId);
    if (payErr) throw new Error(payErr.message);
    if (v.amount !== p.amount) {
      const { error: upd } = await supabase
        .from("loans")
        .update({ outstanding: owedBefore - v.amount })
        .eq("id", loan.id)
        .eq("user_id", userId);
      if (upd) throw new Error(upd.message);
    }
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Removes a logged payment: its amount goes back onto what's owed. */
export async function removeRepayment(id: string): Promise<Result> {
  try {
    const { supabase, userId } = await session();
    const { data: p, error } = await supabase
      .from("loan_payments")
      .select("id, loan_id, amount")
      .eq("id", uuid.parse(id))
      .eq("user_id", userId)
      .eq("kind", "repayment")
      .single();
    if (error) throw new Error("Could not find that payment.");
    const loan = await loadLoan(supabase, p.loan_id);
    const { error: upd } = await supabase
      .from("loans")
      .update({ outstanding: loan.outstanding + p.amount })
      .eq("id", loan.id)
      .eq("user_id", userId);
    if (upd) throw new Error(upd.message);
    const { error: del } = await supabase
      .from("loan_payments")
      .delete()
      .eq("id", p.id)
      .eq("user_id", userId);
    if (del) throw new Error(del.message);
    return done();
  } catch (e) {
    return fail(e);
  }
}

const newLoanSchema = z
  .object({
    name: z.string().trim().min(1, "add a name").max(60),
    outstanding: z.number().int().min(1, "add what you owe").max(1e11),
    emi: money.nullable(),
    emiDay: z.number().int().min(1).max(31).nullable(),
    monthsLeft: z.number().int().min(1).max(600).nullable(),
    ratePct: z.number().min(0).max(60),
    closeBy: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    inOverall: z.boolean().optional(),
    /**
     * Who lent it (owner, 28 Dec 2026). "self": your own savings, kept as
     * money coming back on Status and linked; out of Overall and net worth.
     */
    lender: z.enum(["bank", "person", "self"]).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.emi && !v.emiDay)
      ctx.addIssue({
        code: "custom",
        path: ["EMI date"],
        message: "pick a day",
      });
  });

/**
 * Adds a loan straight from What you owe (owner, 24 Dec 2026), with no goal:
 * with an EMI (amount, day, EMIs left, rate) or with none (money owed to
 * someone, paid back bit by bit). The balance counts from today, and the
 * repaid bar from what's owed now. Budget
 * lines aren't added: EMIs there are typed by hand.
 */
export async function addLoan(
  input: z.input<typeof newLoanSchema>,
): Promise<Result> {
  try {
    const v = newLoanSchema.parse(input);
    const { supabase, userId } = await session();
    const today = todayIST();
    const self = v.lender === "self";
    const withEmi = !self && v.lender !== "person" && !!v.emi && v.emi > 0;
    // From your own savings: the money coming back it carries, first.
    let creditItemId: string | null = null;
    if (self) {
      const item = await supabase
        .from("runway_items")
        .insert({
          user_id: userId,
          kind: "owed_to_me",
          label: v.name,
          amount: Math.min(v.outstanding, 100_000_000),
        })
        .select("id")
        .single();
      if (item.error) throw new Error(item.error.message);
      creditItemId = item.data.id;
    }
    const res = await supabase
      .from("loans")
      .insert({
        user_id: userId,
        name: v.name,
        type: "other",
        // The bar shows repaid against this: what was owed when added.
        principal: v.outstanding,
        emi: withEmi ? v.emi : null,
        emi_day: withEmi ? v.emiDay : null,
        months_left: withEmi ? v.monthsLeft : null,
        rate: withEmi ? v.ratePct : 0,
        outstanding: v.outstanding,
        outstanding_as_of: today,
        balance_confirmed_on: today,
        close_by: v.closeBy && v.closeBy > today ? v.closeBy : null,
        in_overall: self ? false : withEmi ? true : (v.inOverall ?? true),
        credit_item_id: creditItemId,
      })
      .select("id")
      .single();
    if (res.error) {
      if (creditItemId)
        await supabase.from("runway_items").delete().eq("id", creditItemId);
      throw new Error(res.error.message);
    }
    return done(res.data.id);
  } catch (e) {
    return fail(e);
  }
}
