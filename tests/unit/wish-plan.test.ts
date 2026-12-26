import { describe, expect, it } from "vitest";
import type { MindItem } from "@/lib/mind";
import { salaryDates } from "@/lib/salary-month";
import { paysACard } from "@/lib/spending";
import {
  coolingDays,
  nextSalaryDate,
  paidFromFor,
  personalSpend,
  planWishlist,
  potSuggestion,
  salaryWindow,
  type WishPlanInput,
} from "@/lib/wish-plan";

const today = "2026-12-26";
const daysAgo = (n: number) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const want = (
  id: string,
  price: number | null,
  category: MindItem["category"],
  days: number,
  really = false,
  extra: Partial<MindItem> = {},
): MindItem => ({
  id,
  text: id,
  kind: "want",
  price,
  fix: null,
  status: "open",
  createdAt: `${daysAgo(days)}T10:00:00Z`,
  addedOn: daysAgo(days),
  category,
  worth: null,
  doneOn: null,
  really,
  paidFrom: null,
  ...extra,
});

// The mockup's numbers: ₹25,000 Personal, ₹16,500 spent since the salary
// on 24 Dec, a ₹5,000 pot that starts with the January salary, and an
// emergency fund that's full in Dec 2027 at ₹20,500 a month.
const items: MindItem[] = [
  want("Running shoes", 6500, "clothes", 12, true),
  want("Desk lamp", 2400, "home", 1),
  want("Headphones", 11000, "gadget", 41, true),
  want("Weekend trip", 9000, "trip", 18),
  want("Smartwatch", 12000, "gadget", 9),
  want("New phone", 150000, "gadget", 33, true),
];
const base: WishPlanInput = {
  items,
  personal: 25000,
  salary: 120000,
  today,
  lastSalary: "2026-12-24",
  spentSinceSalary: 16500,
  avgSpend: 19000,
  pot: { amount: 5000, balance: 0, since: "2026-12-26" },
  emergency: {
    name: "Emergency fund",
    current: 48000,
    aim: 300000,
    monthly: 20500,
    fullBy: "2027-12-24",
    reached: false,
  },
  nextGoals: ["Travel", "Marriage", "House"],
};
const where = (plan: ReturnType<typeof planWishlist>) =>
  Object.fromEntries(
    plan.buckets.flatMap((b) => b.rows.map((r) => [r.item.text, b.key])),
  );
const rowOf = (plan: ReturnType<typeof planWishlist>, text: string) =>
  plan.buckets.flatMap((b) => b.rows).find((r) => r.item.text === text)!;

describe("salary days", () => {
  it("expects the next salary a month after the last one", () => {
    expect(nextSalaryDate("2026-12-24", today)).toBe("2027-01-24");
    expect(salaryWindow("2026-12-24", today)).toEqual({
      from: "2026-12-24",
      next: "2027-01-24",
    });
  });
  it("falls back to the 25th with no salary found", () => {
    expect(nextSalaryDate(null, "2026-12-20")).toBe("2026-12-25");
    expect(nextSalaryDate(null, today)).toBe("2027-01-25");
    // A salary that's late: the 25th, not a day already gone.
    expect(nextSalaryDate("2026-11-20", today)).toBe("2027-01-25");
  });
  it("finds one salary a month in the bank credits", () => {
    const credits = [
      {
        amount: 118000,
        party: "ACME PAYROLL",
        happened_at: "2026-11-27T05:00:00Z",
      },
      { amount: 2000, party: "Friend", happened_at: "2026-11-28T05:00:00Z" },
      {
        amount: 118000,
        party: "ACME PAYROLL",
        happened_at: "2026-12-24T05:00:00Z",
      },
      {
        amount: 90000,
        party: "Mutual fund redemption",
        happened_at: "2026-12-10T05:00:00Z",
      },
    ];
    expect(salaryDates(credits, null, 120000)).toEqual([
      "2026-11-27",
      "2026-12-24",
    ]);
    expect(salaryDates(credits, "Friend", 120000)).toEqual(["2026-11-28"]);
  });
});

describe("pot suggestion", () => {
  it("is what's usually left of Personal, rounded down to ₹500", () => {
    expect(potSuggestion(25000, 19300)).toEqual({
      amount: 5500,
      basis: "You usually spend about ₹19,300 of your ₹25,000 Personal.",
    });
  });
  it("never goes past half of Personal or below ₹500", () => {
    expect(potSuggestion(25000, 1000).amount).toBe(12500);
    expect(potSuggestion(25000, 30000).amount).toBe(500);
  });
  it("is a tenth of Personal with no history", () => {
    expect(potSuggestion(25000, null).amount).toBe(2500);
  });
});

describe("cooling off", () => {
  it("is longer for bigger things", () => {
    expect(coolingDays(3000, 25000)).toBe(2);
    expect(coolingDays(9000, 25000)).toBe(7);
    expect(coolingDays(20000, 25000)).toBe(30);
  });
});

describe("planWishlist", () => {
  it("puts each want in the month it fits", () => {
    const plan = planWishlist(base);
    expect(plan.left).toBe(8500);
    expect(plan.daysToSalary).toBe(29);
    expect(plan.perDay).toBe(293);
    expect(where(plan)).toEqual({
      "Running shoes": "now",
      "Desk lamp": "now",
      Headphones: "soon",
      "Weekend trip": "later",
      Smartwatch: "later",
      "New phone": "after",
    });
    // Shoes and lamp don't both fit what's left.
    expect(plan.buckets[0].hint).toBe(
      "Enough for one of these. Buy one and the rest move to the pot.",
    );
    expect(rowOf(plan, "Headphones").verdict).toBe(
      "Ready in Mar 2027 from the pot",
    );
    expect(rowOf(plan, "Weekend trip").verdict).toBe(
      "Ready in Apr 2027 from the pot",
    );
    expect(rowOf(plan, "Smartwatch").verdict).toBe(
      "Ready in Jul 2027 from the pot",
    );
  });

  it("says what a want costs you", () => {
    const shoes = rowOf(planWishlist(base), "Running shoes");
    expect(shoes.verdict).toBe("Buy now: fits this month");
    expect(shoes.figures).toEqual({
      personal: "8 days",
      work: "1 day",
      waited: "12 days",
    });
    expect(shoes.facts[0]).toBe(
      "Comes from this month's Personal. Leaves ₹2,000 till salary.",
    );
  });

  it("asks a new want to cool off first", () => {
    const lamp = rowOf(planWishlist(base), "Desk lamp");
    expect(lamp.verdict).toBe("Wait till 27 Dec, then buy");
    expect(lamp.tone).toBe("warning");
  });

  it("holds big wants for the emergency fund and shows the ways there", () => {
    const phone = rowOf(planWishlist(base), "New phone");
    expect(phone.verdict).toBe("Save for it, after your emergency fund");
    expect(phone.ways?.map((w) => [w.title, w.when])).toEqual([
      ["Wait", "Jan 2030"],
      ["Raise the pot to ₹10,000", "Jul 2028"],
      ["Use savings now", "Now"],
      ["Card EMI, 12 months", "Now"],
    ]);
    expect(phone.ways?.[2].cost).toBe(
      "Your emergency fund ends up 8 months late.",
    );
    expect(phone.ways?.[3].cost).toBe(
      "₹12,500 a month off Personal for a year, 50% of it.",
    );
  });

  it("shows goals first, then wants", () => {
    expect(planWishlist(base).ladder).toEqual([
      {
        title: "Emergency fund",
        sub: "₹48,000 of ₹3L · full Dec 2027 at ₹20,500 a month",
      },
      {
        title: "Travel, then Marriage",
        sub: "The ₹20,500 frees up in Jan 2028 and goes here first",
      },
      { title: "Small wants, from the pot", sub: "All planned by Jul 2027" },
      { title: "New phone", sub: "Ready Jan 2030 if you wait" },
    ]);
  });

  it("replans when you buy: what no longer fits moves to the pot", () => {
    const after = planWishlist({
      ...base,
      items: items.map((i) =>
        i.text === "Running shoes"
          ? { ...i, status: "handled", paidFrom: "month", doneOn: today }
          : i,
      ),
      spentSinceSalary: 16500 + 6500,
    });
    // ₹2,000 left: the lamp joins the pot's queue, after the older wants.
    expect(after.left).toBe(2000);
    expect(rowOf(after, "Desk lamp").verdict).toBe(
      "Wait till 27 Dec, then it's set for Jul",
    );
    expect(where(after)["Desk lamp"]).toBe("later");
  });

  it("puts Really want first in the pot's queue", () => {
    const plan = planWishlist({
      ...base,
      items: items.map((i) =>
        i.text === "Smartwatch" ? { ...i, really: true } : i,
      ),
    });
    // Smartwatch (really) now goes before the trip.
    expect(rowOf(plan, "Smartwatch").verdict).toBe(
      "Ready in May 2027 from the pot",
    );
    expect(rowOf(plan, "Weekend trip").verdict).toBe(
      "Ready in Jul 2027 from the pot",
    );
  });

  it("asks for a pot or a price when it can't plan", () => {
    const plan = planWishlist({
      ...base,
      items: [...items, want("Guitar", null, "hobby", 3)],
      pot: { amount: 0, balance: 0, since: null },
    });
    expect(where(plan).Headphones).toBe("nopot");
    expect(where(plan).Guitar).toBe("noprice");
    expect(plan.count).toBe(7);
    expect(plan.unpriced).toBe(1);
  });

  it("lets big wants through once the emergency fund is full", () => {
    const plan = planWishlist({
      ...base,
      emergency: { ...base.emergency!, reached: true, fullBy: null },
    });
    expect(where(plan)["New phone"]).toBe("later");
    expect(plan.ladder[0].sub).toBe("Full. Big wants don't wait for it.");
  });
});

describe("spending against Personal", () => {
  it("counts cards and UPI, not card bills or Budget bills", () => {
    const spent = personalSpend(
      [
        { amount: 1200, date: "2026-12-24" },
        { amount: 800, date: "2026-12-20" },
      ],
      [
        { amount: 450, date: "2026-12-25", party: "CORNER SHOP" },
        { amount: 30000, date: "2026-12-25", party: "CRED Club" },
        { amount: 20000, date: "2026-12-25", party: "LANDLORD" },
      ],
      [20000, 1500],
      "2026-12-24",
      today,
      paysACard,
    );
    expect(spent).toBe(1650);
  });
  it("leaves out saving, settling up and money passed on", () => {
    // From the owner's real week after salary (names changed): only the
    // small shop payments are Personal spending.
    const spent = personalSpend(
      [],
      [
        { amount: 14000, date: "2026-12-24", party: "FLATMATE" },
        { amount: 5000, date: "2026-12-24", party: "BROKER MF" },
        { amount: 65000, date: "2026-12-20", party: "PORTFOLIO MONEY" },
        { amount: 2200, date: "2026-12-24", party: "Own Name" },
        { amount: 496, date: "2026-12-24", party: "SHOP ONE" },
        { amount: 250, date: "2026-12-25", party: "SHOP TWO" },
      ],
      [],
      "2026-12-20",
      today,
      paysACard,
      [
        { amount: 14000, date: "2026-12-24", party: "SOMEONE ELSE" },
        { amount: 10000, date: "2026-12-21", party: "OWN NAME" },
      ],
    );
    expect(spent).toBe(746);
  });
  it("takes a buy from Personal when it fits, else the pot", () => {
    expect(paidFromFor(2000, 8500)).toBe("month");
    expect(paidFromFor(9000, 8500)).toBe("pot");
  });
});
