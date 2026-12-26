import { beforeEach, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw Error("redirect");
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/hybrid-data", () => ({ loadHybridContext: vi.fn() }));
import { createClient } from "@/lib/supabase/server";
import { loadHybridContext } from "@/lib/hybrid-data";
import { loadBudget, loadGoals } from "@/lib/data";
import { toSheet } from "@/lib/simple-budget";
import { todayIST } from "@/lib/dates";
const today = todayIST(),
  rev = "a".repeat(32),
  loanId = "00000000-0000-4000-8000-000000000001";
const sheet = toSheet({
  salary: 170000,
  fixed: [{ id: "rent", name: "Rent", amount: 58015 }],
  save: 61985,
  lines: [],
  fundIds: [],
  emiOverrides: {},
});
const rpc = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  const snapshot = {
    goals: [],
    holdings: [],
    allocations: [],
    goal_bills: [],
    loans: [
      {
        id: loanId,
        name: "Loan",
        type: "personal",
        card_id: null,
        principal: 50000,
        taken_on: null,
        rate: 0,
        emi: 10000,
        months_left: 5,
        total_emis: 5,
        emi_day: 10,
        bill_day: null,
        first_emi: null,
        outstanding: 50000,
        outstanding_as_of: today,
        balance_confirmed_on: today,
        foreclosure_pct: 0,
        foreclosure_gst: false,
      },
    ],
    loan_payments: [],
    incomes: [],
    expenses: [],
    profile: null,
  };
  rpc.mockImplementation(async (name: string) =>
    name === "app_snapshot"
      ? { data: snapshot, error: null }
      : { data: "saved", error: null },
  );
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: { claims: { sub: "owner" } } }) },
    rpc,
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              table === "budget_ratio_plans"
                ? { plan: sheet }
                : { plan_sip_minimums: {} },
            error: null,
          }),
        }),
      }),
    }),
  } as never);
  vi.mocked(loadHybridContext).mockResolvedValue({
    plans: [],
    goalSettings: [],
    holdingDetails: [],
    revision: rev,
    sourceRevision: rev,
    riskTolerance: null,
  } as never);
});
it("actual budget loading uses the guided budget when old income records are empty", async () => {
  const b = await loadBudget();
  expect(b.recordIncome).toBe(0);
  expect(b.budget).toMatchObject({
    income: 170000,
    costs: 98015,
    emis: 10000,
    planMonthly: 61985,
  });
});

it("derives a linked emergency target from changed fixed expenses", async () => {
  const id = "00000000-0000-4000-8000-000000000009";
  const snapshot = {
    goals: [
      {
        id,
        name: "Emergency",
        type: "emergency_fund",
        target_today: 450000,
        target_date: "2028-09-30",
        inflation_rate: 6,
        priority: 1,
        loan_id: null,
      },
    ],
    holdings: [],
    allocations: [],
    goal_bills: [],
    loans: [],
    loan_payments: [],
    incomes: [],
    expenses: [],
    profile: null,
  };
  let savedSheet = structuredClone(sheet);
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: { claims: { sub: "owner" } } }) },
    rpc: async () => ({ data: snapshot, error: null }),
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              table === "budget_ratio_plans"
                ? { plan: savedSheet }
                : { plan_sip_minimums: {} },
            error: null,
          }),
        }),
      }),
    }),
  } as never);
  vi.mocked(loadHybridContext).mockResolvedValue({
    plans: [],
    goalSettings: [
      {
        id,
        planning_settings: { emergencyTargetMonths: 6, targetType: "future" },
      },
    ],
    holdingDetails: [],
    revision: rev,
    sourceRevision: rev,
    riskTolerance: null,
  } as never);
  // This snapshot has no loans, so only fixed costs count (EMIs come from loans).
  const first = await loadGoals();
  expect(first.goals[0].futureTarget).toBe(360000);
  savedSheet = {
    ...savedSheet,
    rows: savedSheet.rows.map((r) =>
      r.id === "rent" ? { ...r, value: 68015 } : r,
    ),
  };
  const changed = await loadGoals();
  expect(changed.goals[0].futureTarget).toBe(420000);
  expect(snapshot.goals[0].target_today).toBe(450000);
});
