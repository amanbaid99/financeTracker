import { withEmergencyTarget } from "./emergency-progress";
import { selfLoanLeft, type SelfLoan, type SelfLoanEntry } from "./self-loan";
import { budgetEssentials } from "./budget-sip-amount";
import { readCardBenefits } from "./card-benefits";
import {
  liveOutstanding,
  type CashbackSpend,
  type EmailSpend,
} from "./card-alerts";
import {
  cashbackUse,
  monthRange,
  readCashback,
  type CashbackBucket,
} from "./card-cashback";
import { bankCutoff, bankNow, type BankMove } from "./bank-alerts";
import {
  syncHealth,
  type SyncHealth,
  type SyncKeyRow,
} from "./card-sync-health";
import { budgetSheetSchema } from "./budget-sheet";
import { loadHybridContext } from "./hybrid-data";
import { readGoalPlanning, readHoldingPlanning } from "./hybrid-settings";
import { goalShort } from "./goal-split";

import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { recentUse, type Card, type Period } from "@/lib/cards";
import { cardColor } from "@/lib/card-colors";

import { emisAhead } from "@/lib/card-emis";
import { loanView, type Loan, type LoanType } from "@/lib/loans";
import { todayIST } from "@/lib/dates";
import { PRIVACY_VERSION } from "@/lib/legal";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import {
  trackGoal,
  type GoalInput,
  type Investment,
  type Link,
  type TrackedGoal,
} from "@/lib/tracker";
import { includedSipRows, sipsByGoal } from "@/lib/budget-sips";
import { mapGoals } from "@/lib/goal-map";

/**
 * The signed-in user, or a redirect to /login. Cached per request.
 *
 * Reads the verified sign-in token (checked locally against Supabase's
 * signing keys, so no extra network call), the same check the proxy makes.
 * Every query still goes through row level security with this token.
 */
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  return {
    supabase,
    user: {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : null,
    },
  };
});

type Row<T extends keyof Database["public"]["Tables"]> = Tables<T>;

/**
 * Everything the signed-in pages show, from one database call
 * (`app_snapshot`, which runs under row level security). Cached per request,
 * so the layout and the page share it.
 */
export interface Snapshot {
  goals: Pick<
    Row<"goals">,
    | "id"
    | "name"
    | "type"
    | "target_today"
    | "target_date"
    | "inflation_rate"
    | "created_at"
    | "loan_id"
    | "loan_outstanding"
    | "loan_emi"
    | "loan_rate"
    | "loan_months_left"
    | "loan_as_of"
    | "loan_foreclosure_pct"
    | "loan_foreclosure_gst"
    | "loan_emi_day"
    | "loan_first_emi"
    | "priority"
    | "plan_rank"
  >[];
  holdings: Pick<
    Row<"holdings">,
    | "id"
    | "kind"
    | "name"
    | "category"
    | "current_value"
    | "monthly_sip"
    | "expected_return_pct"
    | "invested"
    | "updated_at"
    | "isin"
    | "units"
  >[];
  allocations: Pick<
    Row<"goal_allocations">,
    "goal_id" | "holding_id" | "percent"
  >[];
  goal_bills: Pick<
    Row<"goal_bills">,
    "id" | "goal_id" | "name" | "amount" | "every_months" | "next_due"
  >[];
  loans: Pick<
    Row<"loans">,
    | "id"
    | "name"
    | "type"
    | "card_id"
    | "principal"
    | "taken_on"
    | "rate"
    | "emi"
    | "months_left"
    | "total_emis"
    | "emi_day"
    | "bill_day"
    | "first_emi"
    | "outstanding"
    | "outstanding_as_of"
    | "balance_confirmed_on"
    | "foreclosure_pct"
    | "foreclosure_gst"
    | "in_overall"
    | "close_by"
  >[];
  loan_payments: Pick<
    Row<"loan_payments">,
    "loan_id" | "due_date" | "amount" | "paid_on"
  >[];
  incomes: Pick<
    Row<"income_streams">,
    "id" | "label" | "type" | "amount_monthly" | "active"
  >[];
  cards: Pick<
    Row<"credit_cards">,
    | "id"
    | "label"
    | "annual_fee"
    | "statement_day"
    | "year_start"
    | "rewards"
    | "benefits"
    | "best_for"
    | "created_at"
  >[];
  card_milestones: Pick<
    Row<"card_milestones">,
    | "id"
    | "card_id"
    | "name"
    | "target"
    | "period"
    | "deadline"
    | "reward"
    | "created_at"
  >[];
  card_bills: Pick<
    Row<"card_bills">,
    "id" | "card_id" | "month" | "amount" | "due_date" | "paid" | "note"
  >[];
  profile: Pick<
    Row<"profiles">,
    "theme" | "accent" | "plan_lump_sum" | "plan_monthly"
  > | null;
  runway_items: Pick<
    Row<"runway_items">,
    "id" | "kind" | "label" | "amount" | "due" | "done" | "created_at"
  >[];
  settings: Pick<Row<"settings">, "last_cas_import_at"> | null;
  privacy_ok: boolean;
  is_admin: boolean;
}

export const loadSnapshot = cache(async (): Promise<Snapshot> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("app_snapshot", {
    privacy_version: PRIVACY_VERSION,
  });
  if (error) throw new Error(error.message);
  return data as unknown as Snapshot;
});

/** True when the user hasn't accepted the current privacy policy version. */
export const needsPrivacyConsent = cache(async (): Promise<boolean> => {
  return !(await loadSnapshot()).privacy_ok;
});

export interface GoalsData {
  goals: TrackedGoal[];
  sipsIncluded?: boolean;
  investments: Investment[];
  links: Link[];
  today: string;
  theme: string;
  accent: string;
  /** Money plan: savings to put toward goals now, and total monthly investing. Null until set. */
  plan: { lump: number; monthly: number } | null;
}

function check<T>(res: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function readGoals(): Promise<GoalsData> {
  const [snap, hybridContext, rawBudget] = await Promise.all([
    loadSnapshot(),
    loadHybridContext(),
    loadSavedSheet().catch(() => null),
  ]);
  const savedBudget = budgetSheetSchema.safeParse(rawBudget).data;
  const monthlyFixedCosts = budgetEssentials(savedBudget ?? null);
  const goals = { data: snap.goals, error: null };
  const holdings = { data: snap.holdings, error: null };
  const allocations = { data: snap.allocations, error: null };
  const profile = { data: snap.profile };
  const bills = { data: snap.goal_bills, error: null };
  const billRows = check(bills);
  const today = todayIST();
  const investments: Investment[] = check(holdings).map((h) => ({
    id: h.id,
    kind: h.kind,
    name: h.name,
    category: h.category,
    value: h.current_value,
    monthlySip: h.monthly_sip ?? 0,
    returnPct:
      h.expected_return_pct === null ? null : Number(h.expected_return_pct),
    invested: h.invested,
    updatedAt: h.updated_at,
    // Older snapshots (before the units migration) don't carry these.
    isin: h.isin ?? null,
    units: h.units == null ? null : Number(h.units),
    ...readHoldingPlanning(
      hybridContext.holdingDetails.find((d) => d.id === h.id)?.planning_details,
    ),
  }));
  // Old hand-made links (goal_allocations) are no longer used: which money
  // covers which goal is worked out automatically (lib/auto-allocate.ts).
  void allocations;
  const inputs: GoalInput[] = check(goals).map((g): GoalInput => ({
    id: g.id,
    name: g.name,
    type: g.type,
    target: g.target_today,
    targetDate: g.target_date,
    inflationPct: g.inflation_rate === null ? null : Number(g.inflation_rate),
    niceToHave: (g.priority ?? 3) >= 4,
    planRank: g.plan_rank ?? null,
    priorityLevel:
      (g.priority ?? 3) <= 2
        ? "high"
        : (g.priority ?? 3) >= 4
          ? "low"
          : "medium",
    completed:
      hybridContext.goalSettings.find((d) => d.id === g.id)?.status ===
      "completed",
    ...readGoalPlanning(
      hybridContext.goalSettings.find((d) => d.id === g.id)?.planning_settings,
    ),
    bills:
      g.type === "bills_fund"
        ? billRows
            .filter((b) => b.goal_id === g.id)
            .map((b) => ({
              id: b.id,
              name: b.name,
              amount: b.amount,
              everyMonths: b.every_months,
              nextDue: b.next_due,
            }))
        : null,
  }));
  for (let index = 0; index < inputs.length; index++)
    inputs[index] = withEmergencyTarget(inputs[index], monthlyFixedCosts);
  const bare = inputs.map((g) => trackGoal(g, investments, [], today));
  // Links you saved (goal_allocations) are yours; every other goal is
  // filled from what's left (lib/goal-map.ts).
  const saved = check(allocations)
    .map((a) => ({
      goalId: a.goal_id,
      investmentId: a.holding_id,
      percent: Number(a.percent),
    }))
    .filter((l) => inputs.some((g) => g.id === l.goalId && !g.completed));
  const map = mapGoals(bare, investments, saved);
  const links = map.links;
  // Monthly SIPs you set on Budget, per goal.
  const sheetSips = await loadSavedSheet()
    .then((raw) => {
      const sheet = budgetSheetSchema.safeParse(raw).data;
      return {
        included: sheet?.sipsIncluded !== false,
        rows: includedSipRows(sheet),
      };
    })
    .catch(() => ({ included: true, rows: [] }));
  const plannedSips = sipsByGoal(sheetSips.rows);
  const hasSipPlan = plannedSips.size > 0;
  const tracked = inputs.map((g) => {
    const trackedGoal = trackGoal(g, investments, links, today);
    return {
      ...trackedGoal,
      plannedMonthly: hasSipPlan ? (plannedSips.get(g.id) ?? 0) : undefined,
      confirmedMapping: true,
      linkedBy: map.linkedBy[g.id] ?? null,
      cover: {
        taken: trackedGoal.current,
        short: goalShort(trackedGoal),
        why:
          map.linkedBy[g.id] === "you"
            ? "Linked by you."
            : "Picked automatically.",
      },
    };
  });
  return {
    goals: tracked,
    sipsIncluded: sheetSips.included,
    investments,
    links,
    today,
    theme: profile.data?.theme ?? "auto",
    accent: profile.data?.accent ?? "ink",
    plan:
      profile.data &&
      (profile.data.plan_lump_sum !== null ||
        profile.data.plan_monthly !== null)
        ? {
            lump: profile.data.plan_lump_sum ?? 0,
            monthly: profile.data.plan_monthly ?? 0,
          }
        : null,
  };
}

export const loadGoals = cache(readGoals);

/** The user's credit cards with their milestones. */
export const loadCards = cache(
  async (): Promise<{ cards: Card[]; today: string }> => {
    const [snap, { supabase, user }, loans] = await Promise.all([
      loadSnapshot(),
      requireUser(),
      loadLoans(),
    ]);
    const [features, txns] = await Promise.all([
      supabase
        .from("credit_cards")
        .select(
          "id,feature_details,due_day,color,outstanding,outstanding_on,outstanding_at,last4,addon_last4,sort_order",
        )
        .eq("user_id", user.id)
        // Before the card migrations reach the hosted database.
        .then(async (r) =>
          r.error?.code === "42703"
            ? await supabase
                .from("credit_cards")
                .select(
                  "id,feature_details,due_day,color,outstanding,outstanding_on",
                )
                .eq("user_id", user.id)
            : r,
        )
        .then(async (r) =>
          r.error?.code === "42703"
            ? await supabase
                .from("credit_cards")
                .select("id,feature_details,due_day")
                .eq("user_id", user.id)
            : r,
        ),
      // Spends from alert emails in the last 120 days (none until the table exists).
      supabase
        .from("card_transactions")
        .select("id,card_id,amount,kind,merchant,happened_at")
        .eq("user_id", user.id)
        .gte(
          "happened_at",
          new Date(Date.now() - 120 * 86_400_000).toISOString(),
        )
        .then((r) => (r.error ? [] : r.data)),
    ]);
    const spendsByCard = new Map<string, EmailSpend[]>();
    for (const t of txns) {
      const list = spendsByCard.get(t.card_id) ?? [];
      list.push({
        id: t.id,
        amount: t.amount,
        kind: t.kind === "credit" ? "credit" : "spend",
        merchant: t.merchant,
        at: t.happened_at,
      });
      spendsByCard.set(t.card_id, list);
    }
    const featureRows = check(features);
    const details = new Map(
      featureRows.map((c) => [c.id, readCardBenefits(c.feature_details)]),
    );
    const dueDays = new Map(featureRows.map((c) => [c.id, c.due_day]));
    const extra = new Map(
      featureRows.map((c): [string, Partial<Card>] => {
        const r = c as typeof c & {
          color?: string | null;
          outstanding?: number;
          outstanding_on?: string | null;
          outstanding_at?: string | null;
          last4?: string | null;
          addon_last4?: string | null;
          sort_order?: number | null;
        };
        const base = {
          color: r.color ?? null,
          last4: r.last4 ?? null,
          addonLast4: r.addon_last4 ?? null,
          sortOrder: r.sort_order ?? null,
          alertSpends: (spendsByCard.get(c.id) ?? [])
            .filter((t) => t.kind === "spend")
            .map((t) => ({ day: todayIST(new Date(t.at)), amount: t.amount })),
        };
        if (!r.outstanding_on)
          return [
            c.id,
            {
              ...base,
              outstanding: null,
              outstandingOn: null,
              outstandingAt: null,
              typedOutstanding: null,
              emailSpends: [],
            },
          ];
        const typed = r.outstanding ?? 0;
        const live = liveOutstanding(
          typed,
          r.outstanding_at ?? null,
          spendsByCard.get(c.id) ?? [],
        );
        // The total is current as of the newest spend counted, so unbilled stays fresh.
        const newest = live.since[0]
          ? todayIST(new Date(live.since[0].at))
          : null;
        return [
          c.id,
          {
            ...base,
            outstanding: live.amount,
            outstandingOn:
              newest && newest > r.outstanding_on ? newest : r.outstanding_on,
            // Amounts typed before email spends have a stand-in time (midnight the next day): not shown.
            outstandingAt:
              live.since[0]?.at ??
              (r.outstanding_at &&
              todayIST(new Date(r.outstanding_at)) === r.outstanding_on
                ? r.outstanding_at
                : null),
            typedOutstanding: {
              amount: typed,
              on: r.outstanding_on,
              at: r.outstanding_at ?? null,
            },
            emailSpends: live.since,
          },
        ];
      }),
    );
    const cards = { data: snap.cards, error: null };
    const milestones = { data: snap.card_milestones, error: null };
    const bills = { data: snap.card_bills, error: null };
    const ms = check(milestones);
    const bs = check(bills);
    const today = todayIST();
    const list: Card[] = check(cards).map((c) => ({
      id: c.id,
      label: c.label,
      featureDetails: details.get(c.id) ?? null,
      annualFee: c.annual_fee,
      statementDay: c.statement_day,
      dueDay: dueDays.get(c.id) ?? null,
      ...(extra.get(c.id) ?? {}),
      emisAhead: emisAhead(loans, c.id, today),
      emiPurchases: loans.flatMap((l) =>
        l.cardId === c.id && l.principal && l.emi && l.firstEmi && l.totalEmis
          ? [
              {
                principal: l.principal,
                emi: l.emi,
                firstEmi: l.firstEmi,
                totalEmis: l.totalEmis,
              },
            ]
          : [],
      ),
      yearStart: c.year_start,
      rewards: c.rewards,
      benefits: c.benefits ?? [],
      bestFor: c.best_for ?? [],
      milestones: ms
        .filter((m) => m.card_id === c.id)
        .map((m) => ({
          id: m.id,
          name: m.name,
          target: m.target,
          period: m.period as Period,
          deadline: m.deadline,
          reward: m.reward,
          createdAt: m.created_at,
        })),
      bills: bs
        .filter((b) => b.card_id === c.id)
        .map((b) => ({
          id: b.id,
          month: b.month,
          amount: b.amount,
          dueDate: b.due_date,
          paid: b.paid,
          note: b.note,
        })),
    }));
    // Your order first (sort_order), then busiest first. Colours stay with the card: a card without a picked
    // colour keeps the one from its place in the order you added them.
    const use = new Map(
      list.map((c) => [
        c.id,
        recentUse(
          c,
          (spendsByCard.get(c.id) ?? []).map((x) => ({
            amount: x.amount,
            kind: x.kind,
            day: todayIST(new Date(x.at)),
          })),
          today,
        ),
      ]),
    );
    return {
      today,
      cards: list
        .map((c, i) => ({ ...c, color: cardColor(c.color, i) }))
        .sort(
          (a, b) =>
            (a.sortOrder ?? 1000) - (b.sortOrder ?? 1000) ||
            use.get(b.id)! - use.get(a.id)!,
        ),
    };
  },
);

/** Show on Status, which the snapshot doesn't carry. */
const loadLoanFlags = cache(async () => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("loans")
    .select("id,on_status")
    .eq("user_id", user.id);
  const map = new Map<string, { onStatus: boolean }>();
  if (!error)
    for (const l of data ?? []) map.set(l.id, { onStatus: l.on_status });
  return map;
});

/** Every loan with its marked payments and the goal saving to close it. */
export const loadLoans = cache(async (): Promise<Loan[]> => {
  const [snap, flags] = await Promise.all([loadSnapshot(), loadLoanFlags()]);
  const loans = { data: snap.loans, error: null };
  const payments = { data: snap.loan_payments, error: null };
  const goals = {
    data: snap.goals
      .filter((g) => g.loan_id)
      .map((g) => ({ id: g.id, name: g.name, loan_id: g.loan_id })),
    error: null,
  };
  const ps = check(payments);
  const gs = check(goals);
  return check(loans).map((l) => {
    const g = gs.find((x) => x.loan_id === l.id);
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
      confirmedOn: l.balance_confirmed_on,
      foreclosurePct:
        l.foreclosure_pct === null ? null : Number(l.foreclosure_pct),
      foreclosureGst: l.foreclosure_gst,
      inOverall: l.in_overall ?? true,
      closeBy: l.close_by ?? null,
      onStatus: flags.get(l.id)?.onStatus ?? false,
      payments: ps
        .filter((p) => p.loan_id === l.id)
        .map((p) => ({
          dueDate: p.due_date,
          amount: p.amount,
          paidOn: p.paid_on,
        })),
      goal: g ? { id: g.id, name: g.name } : null,
    };
  });
});

/** Money in and money out for the budget, plus EMIs and SIPs from the app. */
/** A saved budget is the source for planning, regardless of how it was created. */
const loadSavedSheet = cache(async () => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("budget_ratio_plans")
    .select("plan")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error)
    throw Error(
      "Your saved budget could not be loaded. Reload before planning SIPs.",
    );
  return data?.plan ?? null;
});

/**
 * What a new budget starts from: your salary from your income records, and
 * the EMIs of open loans. Budget itself lives in the saved sheet
 * (lib/budget-ratio-data.ts).
 */
export const loadBudget = cache(async () => {
  const [snap, loans, goals] = await Promise.all([
    loadSnapshot(),
    loadLoans(),
    loadGoals(),
  ]);
  const today = goals.today;
  const loanEmis = loans
    .map((l) => ({ id: l.id, name: l.name, view: loanView(l, today) }))
    .filter((x) => !x.view.closed && x.view.state.emi > 0)
    .map((x) => ({ id: x.id, name: x.name, emi: x.view.state.emi }));
  const recordIncome = check({ data: snap.incomes, error: null })
    .filter((i) => i.active)
    .reduce((s, i) => s + i.amount_monthly, 0);
  return { recordIncome, loanEmis };
});

/** Current balances only. No performance history or market-price fetch. */
export const loadCurrentNetWorth = cache(async () => {
  const [g, loans] = await Promise.all([loadGoals(), loadLoans()]);
  return {
    assets: Math.round(g.investments.reduce((sum, i) => sum + i.value, 0)),
    liabilities: Math.round(
      loans.reduce(
        (sum, l) => sum + Math.max(0, loanView(l, g.today).state.balance),
        0,
      ),
    ),
  };
});

/**
 * The bank balance: the one typed on Status, minus money out and plus money
 * in from the bank's alert emails since it was typed. `typed` and `on` are
 * what was typed and when; `since` lists the emailed moves counted.
 */
export const loadBank = cache(
  async (): Promise<{
    balance: number | null;
    on: string | null;
    typed: number | null;
    since: BankMove[];
    out: number;
    in: number;
    /** A bank alert arrived in the last 14 days, so payments come from email. */
    fromEmail: boolean;
    /** The balance came from the bank's daily balance email. */
    emailed: boolean;
    /** Money in over the last 62 days, newest first (IST dates). */
    credits: { amount: number; party: string | null; date: string }[];
  }> => {
    const { supabase, user } = await requireUser();
    const pick = (cols: string) =>
      supabase
        .from("settings")
        .select(cols)
        .eq("user_id", user.id)
        .maybeSingle<{
          bank_balance: number | null;
          bank_balance_on: string | null;
          bank_balance_at: string | null;
          bank_balance_emailed?: boolean;
        }>();
    const [first, moves] = await Promise.all([
      pick("bank_balance,bank_balance_on,bank_balance_at,bank_balance_emailed"),
      supabase
        .from("bank_transactions")
        .select("id,amount,kind,party,happened_at")
        .eq("user_id", user.id)
        .gte("happened_at", new Date(Date.now() - 62 * 864e5).toISOString())
        .order("happened_at", { ascending: false }),
    ]);
    // Until the balance email migration reaches the hosted database.
    const settings =
      first.error?.code === "42703"
        ? await pick("bank_balance,bank_balance_on,bank_balance_at")
        : first;
    const empty = {
      since: [],
      out: 0,
      in: 0,
      fromEmail: false,
      emailed: false,
      credits: [],
    };
    // Until the bank migrations reach the hosted database, show the page
    // with what's there rather than failing.
    if (settings.error?.code === "42703") {
      const old = await supabase
        .from("settings")
        .select("bank_balance,bank_balance_on")
        .eq("user_id", user.id)
        .maybeSingle();
      if (old.error?.code === "42703")
        return { balance: null, on: null, typed: null, ...empty };
      if (old.error) throw new Error(old.error.message);
      const typed = old.data?.bank_balance ?? null;
      return {
        balance: typed,
        on: old.data?.bank_balance_on ?? null,
        typed,
        ...empty,
      };
    }
    if (settings.error) throw new Error(settings.error.message);
    const typed = settings.data?.bank_balance ?? null;
    const on = settings.data?.bank_balance_on ?? null;
    const rows: BankMove[] = moves.error
      ? []
      : (moves.data ?? []).map((m) => ({
          id: m.id,
          amount: m.amount,
          kind: m.kind as BankMove["kind"],
          party: m.party,
          at: new Date(m.happened_at).toISOString(),
        }));
    const now = bankNow(
      typed,
      bankCutoff(settings.data?.bank_balance_at ?? null, on),
      rows,
    );
    const fortnight = new Date(Date.now() - 14 * 864e5).toISOString();
    return {
      balance: now.balance,
      on,
      typed,
      since: now.since,
      out: now.out,
      in: now.in,
      fromEmail: rows.some((m) => m.at >= fortnight),
      emailed: settings.data?.bank_balance_emailed === true,
      credits: rows
        .filter((m) => m.kind === "credit")
        .map((m) => ({
          amount: m.amount,
          party: m.party,
          date: todayIST(new Date(m.at)),
        })),
    };
  },
);

/** A payment logged on a loan with no EMI. */
export interface Repayment {
  id: string;
  loanId: string;
  amount: number;
  date: string;
  note: string | null;
}

/** Payments logged on loans with no EMI, newest first. */
export const loadRepayments = cache(async (): Promise<Repayment[]> => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("loan_payments")
    .select("id,loan_id,amount,paid_on,note,created_at")
    .eq("user_id", user.id)
    .eq("kind", "repayment")
    .order("paid_on", { ascending: false })
    .order("created_at", { ascending: false });
  // Until the repayments migration reaches the hosted database.
  if (error?.code === "42703") return [];
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    loanId: r.loan_id,
    amount: r.amount,
    date: r.paid_on,
    note: r.note,
  }));
});

/** The day of the last backup download, or null. */
export const loadBackupOn = cache(async (): Promise<string | null> => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("settings")
    .select("backup_on")
    .eq("user_id", user.id)
    .maybeSingle();
  // Until the backup_on migration reaches the hosted database.
  if (error?.code === "42703") return null;
  if (error) throw new Error(error.message);
  return data?.backup_on ?? null;
});

/** The newest CAS from email still waiting for review, or null. */
export const loadPendingStatement = cache(
  async (): Promise<{
    id: string;
    source: string;
    statementDate: string | null;
    funds: number;
  } | null> => {
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("pending_statements")
      .select("id, source, statement_date, statement")
      .eq("user_id", user.id)
      .eq("status", "new")
      .order("received_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    // Until the pending_statements migration reaches the hosted database.
    if (error?.code === "42P01" || error?.code === "PGRST205") return null;
    if (error) throw new Error(error.message);
    if (!data) return null;
    const holdings = (data.statement as { holdings?: unknown[] }).holdings;
    return {
      id: data.id,
      source: data.source,
      statementDate: data.statement_date,
      funds: Array.isArray(holdings) ? holdings.length : 0,
    };
  },
);

/** Card spends from email: how the Gmail script is doing, or null when it's off. */
export const loadSyncHealth = cache(async (): Promise<SyncHealth | null> => {
  const { supabase, user } = await requireUser();
  const [keyRes, spendRes] = await Promise.all([
    supabase
      .from("card_alert_keys")
      .select("created_at,last_used_at,last_added,last_unmatched,script_url")
      .eq("user_id", user.id)
      .maybeSingle()
      // Until the sync health migration reaches the hosted database.
      .then(async (r) =>
        r.error?.code === "42703"
          ? await supabase
              .from("card_alert_keys")
              .select("created_at,last_used_at")
              .eq("user_id", user.id)
              .maybeSingle()
          : r,
      ),
    supabase
      .from("card_transactions")
      .select("happened_at,credit_cards(label)")
      .eq("user_id", user.id)
      .order("happened_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (keyRes.error || !keyRes.data) return null;
  const k = keyRes.data as SyncKeyRow;
  const spend = spendRes.error ? null : spendRes.data;
  return syncHealth(
    {
      created_at: k.created_at,
      last_used_at: k.last_used_at,
      last_added: k.last_added ?? 0,
      last_unmatched: k.last_unmatched ?? [],
      script_url: k.script_url ?? null,
    },
    spend
      ? { card: spend.credit_cards?.label ?? "a card", at: spend.happened_at }
      : null,
    new Date().toISOString(),
  );
});

/**
 * One card's cashback page: its saved buckets (null until set up) and its
 * spends from alert emails in a calendar month (IST). `cashbackReady` is
 * false until the cashback migration reaches the hosted database.
 */
export async function loadCashback(
  cardId: string,
  month: string,
): Promise<{
  buckets: CashbackBucket[] | null;
  spends: CashbackSpend[];
  cashbackReady: boolean;
}> {
  const { supabase, user } = await requireUser();
  const { first, next } = monthRange(month);
  const istStart = (day: string) => `${day}T00:00:00+05:30`;
  const [card, txns] = await Promise.all([
    supabase
      .from("credit_cards")
      .select("cashback")
      .eq("id", cardId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("card_transactions")
      .select("id,amount,kind,merchant,happened_at,via_upi,bucket")
      .eq("user_id", user.id)
      .eq("card_id", cardId)
      .gte("happened_at", istStart(first))
      .lt("happened_at", istStart(next))
      .order("happened_at", { ascending: false }),
  ]);
  const ready = !card.error && !txns.error;
  // Before the migration: the same spends without via_upi and bucket.
  const rows = txns.error
    ? (
        (
          await supabase
            .from("card_transactions")
            .select("id,amount,kind,merchant,happened_at")
            .eq("user_id", user.id)
            .eq("card_id", cardId)
            .gte("happened_at", istStart(first))
            .lt("happened_at", istStart(next))
            .order("happened_at", { ascending: false })
        ).data ?? []
      ).map((t) => ({ ...t, via_upi: false, bucket: null }))
    : txns.data;
  return {
    buckets: card.error ? null : readCashback(card.data?.cashback),
    spends: rows.map((t) => ({
      id: t.id,
      amount: t.amount,
      kind: t.kind === "credit" ? "credit" : "spend",
      merchant: t.merchant,
      at: t.happened_at,
      viaUpi: t.via_upi,
      bucket: t.bucket,
    })),
    cashbackReady: ready,
  };
}

/** One cashback bucket's use this month, for the small Status strip. */
export interface CashbackCap {
  label: string;
  earned: number;
  cap: number;
  /** More spend that still earns cashback before the cap. */
  roomLeft: number;
  full: boolean;
}

/** Status shows only the 5% caps (owner, 19 Dec 2026). */
const STATUS_RATE_BPS = 500;

/**
 * The 5% cashback caps this month on every card that has one, for Status:
 * how much is used and how much more you can spend before the cap, so you
 * know which card to reach for. Cards without a 5% bucket are left out.
 * Empty when none has one (or before the migration).
 */
export async function loadCashbackCaps(
  month: string,
): Promise<{ cardId: string; label: string; caps: CashbackCap[] }[]> {
  const { supabase, user } = await requireUser();
  const { first, next } = monthRange(month);
  const istStart = (day: string) => `${day}T00:00:00+05:30`;
  const cards = await supabase
    .from("credit_cards")
    .select("id,label,cashback")
    .eq("user_id", user.id)
    .not("cashback", "is", null)
    .order("label");
  const withBuckets = (cards.data ?? [])
    .map((c) => ({ ...c, buckets: readCashback(c.cashback) }))
    .filter((c) => c.buckets?.some((b) => b.rateBps === STATUS_RATE_BPS));
  if (cards.error || withBuckets.length === 0) return [];
  const txns = await supabase
    .from("card_transactions")
    .select("id,card_id,amount,kind,merchant,happened_at,via_upi,bucket")
    .eq("user_id", user.id)
    .in(
      "card_id",
      withBuckets.map((c) => c.id),
    )
    .gte("happened_at", istStart(first))
    .lt("happened_at", istStart(next));
  if (txns.error) return [];
  return withBuckets.map((c) => {
    const spends = txns.data
      .filter((t) => t.card_id === c.id)
      .map((t) => ({
        id: t.id,
        amount: t.amount,
        kind: t.kind === "credit" ? ("credit" as const) : ("spend" as const),
        merchant: t.merchant,
        at: t.happened_at,
        viaUpi: t.via_upi,
        bucket: t.bucket,
      }));
    return {
      cardId: c.id,
      label: c.label,
      caps: cashbackUse(spends, c.buckets!)
        .buckets.filter((u) => u.bucket.rateBps === STATUS_RATE_BPS)
        .map((u) => ({
          label: u.bucket.label,
          earned: u.earned,
          cap: u.bucket.cap,
          roomLeft: u.roomLeft,
          full: u.full,
        })),
    };
  });
}

/** The self loan's log, oldest first, and the goal that plans its payback. */
export const loadSelfLoan = cache(async (): Promise<SelfLoan> => {
  const { supabase, user } = await requireUser();
  const [log, goal] = await Promise.all([
    supabase
      .from("self_loan_entries")
      .select("id,kind,amount,on_date,note")
      .eq("user_id", user.id)
      .order("on_date")
      .order("created_at"),
    supabase
      .from("goals")
      .select("id,target_date")
      .eq("user_id", user.id)
      .eq("self_loan", true)
      .maybeSingle(),
  ]);
  // Until the self loan migration reaches the hosted database.
  if (log.error?.code === "42P01" || log.error?.code === "PGRST205")
    return { entries: [], left: 0, goal: null };
  if (log.error) throw new Error(log.error.message);
  const entries: SelfLoanEntry[] = (log.data ?? []).map((e) => ({
    id: e.id,
    kind: e.kind as SelfLoanEntry["kind"],
    amount: e.amount,
    date: e.on_date,
    note: e.note,
  }));
  return {
    entries,
    left: selfLoanLeft(entries),
    goal: goal.data
      ? { id: goal.data.id, clearBy: goal.data.target_date }
      : null,
  };
});
