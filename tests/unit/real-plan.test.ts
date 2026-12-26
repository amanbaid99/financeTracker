// A real goal list (names changed) run through the tracker and money plan,
// to catch numbers that look wrong on screen.
import { describe, expect, it } from "vitest";
import { splitAmount } from "@/lib/goal-split";
import { goalHeadline } from "@/lib/goal-summary";
import {
  trackGoal,
  type GoalInput,
  type Investment,
  type Link,
} from "@/lib/tracker";

const TODAY = "2026-10-28";
const inv = (
  id: string,
  kind: string,
  category: string | null,
  value: number,
  returnPct: number | null = null,
): Investment => ({
  id,
  kind,
  name: id,
  category,
  value,
  monthlySip: 0,
  returnPct,
});
const investments: Investment[] = [
  inv("nps", "nps", "nps", 12000),
  inv("epf", "epf", "epf_vpf", 200000),
  inv("n50", "mutual_fund", "equity_index", 2603),
  inv("elss", "mutual_fund", "elss", 20614),
  { ...inv("goldetf", "stock", "direct_equity", 6047, 8), name: "Gold etf" },
  inv("arb", "mutual_fund", "liquid_fund", 5009),
  inv("us", "stock", "direct_equity", 47000),
  inv("flexi", "mutual_fund", "flexi_cap", 2457),
  inv("mid", "mutual_fund", "mid_small_cap", 2378),
  inv("axis", "mutual_fund", "liquid_fund", 5000),
  inv("au", "savings", "savings_account", 8900),
  inv("abliq", "mutual_fund", "liquid_fund", 5000),
  inv("dsp1", "mutual_fund", "liquid_fund", 10000),
  inv("post", "savings", "savings_account", 70000),
  inv("dsp2", "mutual_fund", "liquid_fund", 128000),
];
const L = (goalId: string, ...ids: string[]): Link[] =>
  ids.map((investmentId) => ({ goalId, investmentId, percent: 100 }));
const links: Link[] = [
  ...L("ret", "nps", "epf", "n50"),
  ...L("mar", "elss", "goldetf", "arb"),
  ...L("hdp", "us", "flexi", "mid"),
  ...L("ef1", "axis"),
  ...L("trv", "au"),
  ...L("idfc", "abliq"),
  ...L("sink", "dsp1"),
  ...L("ef2", "post"),
  ...L("job", "dsp2"),
];
const loan = (outstanding: number, emi: number, ratePct: number) => ({
  outstanding,
  emi,
  ratePct,
  monthsLeft: null,
  asOf: "2026-10-26",
});
const once = (name: string, amount: number, nextDue: string) => ({
  name,
  amount,
  everyMonths: 0,
  nextDue,
});
const yearly = (name: string, amount: number, nextDue: string) => ({
  name,
  amount,
  everyMonths: 12,
  nextDue,
});
const goals: GoalInput[] = [
  {
    id: "ret",
    name: "Retirement",
    type: "retirement",
    target: 10000000,
    targetDate: "2060-12-31",
    inflationPct: 6,
  },
  {
    id: "mar",
    name: "Marriage",
    type: "wedding",
    target: 500000,
    targetDate: "2028-02-25",
    inflationPct: 6,
  },
  {
    id: "hdp",
    name: "House down payment",
    type: "house_down_payment",
    target: 2000000,
    targetDate: "2045-12-31",
    inflationPct: 6,
  },
  {
    id: "ef1",
    name: "Emergency fund",
    type: "emergency_fund",
    target: 300000,
    targetDate: "2027-12-31",
    inflationPct: null,
  },
  {
    id: "trv",
    name: "Travel",
    type: "custom",
    target: 50000,
    targetDate: "2027-06-30",
    inflationPct: null,
  },
  {
    id: "idfc",
    name: "IDFC loan",
    type: "loan_payoff",
    target: 153650,
    targetDate: null,
    inflationPct: null,
    loan: loan(153650, 13711, 11.99),
  },
  {
    id: "hdfc1",
    name: "HDFC 1",
    type: "loan_payoff",
    target: 184557,
    targetDate: null,
    inflationPct: null,
    loan: loan(184557, 5102, 11.88),
  },
  {
    id: "hdfc2",
    name: "HDFC 2",
    type: "loan_payoff",
    target: 331762,
    targetDate: null,
    inflationPct: null,
    loan: loan(331762, 9913, 10.8),
  },
  {
    id: "sink",
    name: "Sinking fund",
    type: "bills_fund",
    target: 110000,
    targetDate: null,
    inflationPct: null,
    bills: [
      yearly("My Health insurance", 15000, "2027-02-01"),
      yearly("Gym", 20000, "2027-03-01"),
      yearly("Moms health insurance", 25000, "2027-03-01"),
      yearly("Dads health insurance", 20000, "2027-09-01"),
      yearly("My Term insurance", 30000, "2027-10-01"),
    ],
  },
  {
    id: "ef2",
    name: "Emergency fund 2",
    type: "emergency_fund",
    target: 400000,
    targetDate: null,
    inflationPct: null,
  },
  {
    id: "house",
    name: "House",
    type: "house_down_payment",
    target: 2000000,
    targetDate: "2030-12-31",
    inflationPct: 6,
  },
  {
    id: "job",
    name: "JOB transition",
    type: "bills_fund",
    target: 137452,
    targetDate: null,
    inflationPct: null,
    bills: [
      once("Dec expenses", 25000, "2026-12-01"),
      once("IDFC emi 2", 13711, "2026-12-03"),
      once("HDFC emi 2", 15015, "2026-12-15"),
      once("Jan expenses", 25000, "2027-01-01"),
      once("Fnf", 30000, "2027-01-01"),
      once("IDFC emi 3", 13711, "2027-01-03"),
      once("HDFC emi 3", 15015, "2027-01-15"),
    ],
  },
];
const tracked = goals.map((g) => trackGoal(g, investments, links, TODAY));
const byId = (id: string) => tracked.find((g) => g.id === id)!;

describe("real goal list", () => {
  it("a bills fund that's nearly full asks only for what's missing", () => {
    const job = byId("job");
    expect(job.billsFund).toMatchObject({
      topUpNow: 9452,
      needsToday: 137452,
      monthlyNeed: 3151,
    });
    expect(goalHeadline(job).text).toBe("Needs ₹3,151 more a month");
    expect(job.progress).toBeCloseTo(128000 / 137452);
  });

  it("repeating bills need at least their steady monthly amount", () => {
    const sink = byId("sink");
    expect(sink.billsFund?.monthlyNeed).toBe(10000);
    expect(goalHeadline(sink).text).toBe("Needs ₹10,000 more a month");
  });

  it("the split doesn't pour everything into the bills fund", () => {
    const plan = splitAmount(tracked, 65000, "monthly");
    const job = plan.parts.find((p) => p.goal.id === "job")!;
    // Its ₹3,151 a month, rounded up to ₹500.
    expect(job.amount).toBe(3500);
    // The rest reaches other goals: emergency fund, bills, then by date.
    expect(plan.parts.find((p) => p.goal.id === "ef1")?.amount).toBeGreaterThan(
      0,
    );
    expect(plan.parts.find((p) => p.goal.id === "trv")?.amount).toBeGreaterThan(
      0,
    );
    expect(plan.parts.reduce((t, p) => t + p.amount, 0) + plan.left).toBe(
      65000,
    );
  });

  it("loans whose EMIs close them first ask for nothing", () => {
    expect(goalHeadline(byId("idfc")).text).toBe("EMIs close it in Oct 2027");
    expect(byId("hdfc1").extraSipNeeded).toBe(0);
  });
});

describe("Ask: where should an amount go", () => {
  it("reads the amount and whether it repeats", async () => {
    const { amountQuestion } = await import("@/lib/ask/amount");
    expect(amountQuestion("Where should 10k go?")).toEqual({
      amount: 10000,
      frequency: "unknown",
    });
    expect(amountQuestion("Where should I invest ₹10,000 a month?")).toEqual({
      amount: 10000,
      frequency: "monthly",
    });
    expect(amountQuestion("I got a 1.5L bonus, where should I put it")).toEqual(
      { amount: 150000, frequency: "once" },
    );
    expect(amountQuestion("₹10,000 once")?.frequency).toBe("once");
    expect(
      amountQuestion(
        "I need ₹50,000 for a treatment, where should it come from?",
      ),
    ).toBeNull();
    expect(amountQuestion("Am I on track?")).toBeNull();
  });

  it("splits a one-time ₹10,000 with the app's own rules, once, with codes only", async () => {
    const { splitFacts } = await import("@/lib/ask/amount");
    const codeOf: Record<string, string> = {};
    investments.forEach((i, n) => (codeOf[i.id] = `[I${n + 1}]`));
    tracked.forEach((g, n) => (codeOf[g.id] = `[G${n + 1}]`));
    const s = splitFacts({
      q: { amount: 10000, frequency: "once" },
      goals: tracked,
      todayISO: TODAY,
      codeOf,
    });
    // Every rupee goes somewhere exactly once: the parts and what's left add up to ₹10,000.
    const stepTotal = [
      ...s.facts.matchAll(/^- (₹[\d,]+) (?:for|is left over)/gm),
    ]
      .map((m) => Number(m[1].replace(/[₹,]/g, "")))
      .reduce((a, b) => a + b, 0);
    expect(stepTotal).toBe(10000);
    // No names the user typed.
    for (const g of goals) expect(s.facts).not.toContain(g.name);
    for (const i of investments) expect(s.facts).not.toContain(`${i.name} `);
  });

  it("catches figures the facts don't support", async () => {
    const { unsupportedFigures } = await import("@/lib/ask/amount");
    const facts =
      "- ₹10,000 into [I5], for [G9].\n- Target ₹3,00,000; saved ₹5,000.";
    expect(
      unsupportedFigures(
        "Put ₹10,000 into [I5]. That gets you to ₹15,000.",
        facts,
        [10000],
      ),
    ).toEqual(["₹15,000"]);
    expect(
      unsupportedFigures("Put ₹10,000 into [I5].", facts, [10000]),
    ).toEqual([]);
    expect(unsupportedFigures("That's 50% of the way.", facts)).toEqual([
      "50%",
    ]);
  });
});
