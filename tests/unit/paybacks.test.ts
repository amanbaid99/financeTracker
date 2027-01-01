import { describe, expect, it } from "vitest";
import {
  openCredits,
  paidBackBySpend,
  suggestPaybacks,
  type Credit,
  type Payback,
  type PaybackSpend,
} from "@/lib/paybacks";
import { monthSpending } from "@/lib/spending";

const today = "2026-12-30";
const spends: PaybackSpend[] = [
  {
    source: "card",
    id: "trip",
    name: "IBIBO GROUP PVT LTD",
    amount: 22959,
    date: "2026-12-20",
  },
  {
    source: "card",
    id: "dinner",
    name: "RSP DISTRICT DINING RZ",
    amount: 5954,
    date: "2026-12-26",
  },
  {
    source: "card",
    id: "lunch",
    name: "SWIGGY",
    amount: 1200,
    date: "2026-12-10",
  },
];
const credit = (
  id: string,
  amount: number,
  party: string,
  date: string,
): Credit => ({ id, amount, party, date });

describe("suggestPaybacks", () => {
  it("matches a friend's money to the spend of the same amount", () => {
    const got = suggestPaybacks({
      credits: [
        credit("c1", 22960, "PRIYA SHAH", "2026-12-28"),
        credit("c2", 5955, "PRIYA SHAH", "2026-12-27"),
      ],
      spends,
      paybacks: [],
      self: null,
      today,
    });
    expect(got.map((s) => [s.credit.id, s.spend.id, s.amount, s.half])).toEqual(
      [
        ["c1", "trip", 22959, false],
        ["c2", "dinner", 5954, false],
      ],
    );
  });

  it("matches half a spend: you split it", () => {
    const [s] = suggestPaybacks({
      credits: [credit("c1", 600, "PRIYA SHAH", "2026-12-12")],
      spends,
      paybacks: [],
      self: null,
      today,
    });
    expect(s).toMatchObject({ amount: 600, half: true });
    expect(s.spend.id).toBe("lunch");
  });

  it("leaves out money from businesses, from you, before the spend or too late", () => {
    const got = suggestPaybacks({
      credits: [
        credit("a", 22959, "DSP MUTUAL FUND REDEMPTION AC", "2026-12-28"),
        credit("b", 22959, "ME MYSELF", "2026-12-28"),
        credit("c", 5954, "PRIYA SHAH", "2026-12-25"),
        credit("d", 1200, "PRIYA SHAH", "2026-01-01"),
      ],
      spends,
      paybacks: [],
      self: "Me Myself",
      today,
    });
    expect(got).toEqual([]);
  });

  it("prefers the exact amount over a near one", () => {
    const got = suggestPaybacks({
      credits: [
        credit("near", 5960, "PRIYA SHAH", "2026-12-28"),
        credit("exact", 5954, "RAVI MEHTA", "2026-12-28"),
      ],
      spends: spends.filter((s) => s.id === "dinner"),
      paybacks: [],
      self: null,
      today,
    });
    expect(got.map((s) => s.credit.id)).toEqual(["exact"]);
  });

  it("doesn't suggest one spend twice, or a credit you answered", () => {
    const answered: Payback[] = [{ creditId: "c9", spend: null }];
    const got = suggestPaybacks({
      credits: [
        credit("c1", 5954, "PRIYA SHAH", "2026-12-27"),
        credit("c2", 5954, "RAVI MEHTA", "2026-12-28"),
        credit("c9", 22959, "PRIYA SHAH", "2026-12-28"),
      ],
      spends,
      paybacks: answered,
      self: null,
      today,
    });
    // The same amount twice: the one closer to the spend wins.
    expect(got.map((s) => s.credit.id)).toEqual(["c1"]);
  });
});

describe("paid back spends", () => {
  it("adds up what's paid back on each spend", () => {
    const paid = paidBackBySpend([
      { creditId: "a", spend: { source: "card", id: "lunch", amount: 600 } },
      { creditId: "b", spend: { source: "card", id: "lunch", amount: 600 } },
      { creditId: "c", spend: null },
    ]);
    expect(paid).toEqual(new Map([["card:lunch", 1200]]));
  });

  it("takes it off what you spent, never below zero", () => {
    const m = monthSpending(
      "2026-12",
      [
        {
          id: "trip",
          cardId: "a",
          amount: 22959,
          merchant: "IBIBO GROUP PVT LTD",
          date: "2026-12-20",
          category: null,
        },
        {
          id: "lunch",
          cardId: "a",
          amount: 1200,
          merchant: "SWIGGY",
          date: "2026-12-10",
          category: null,
        },
      ],
      [],
      [{ id: "a", label: "Card A" }],
      {},
      null,
      new Map([
        ["card:trip", 30000],
        ["card:lunch", 600],
      ]),
    );
    expect(m.total).toBe(600);
    expect(m.paidBack).toBe(22959 + 600);
    expect(m.items.food?.[0]).toMatchObject({ amount: 1200, paidBack: 600 });
    expect(m.byCategory.map((s) => s.key)).toEqual(["food"]);
  });

  it("lists money from people you haven't answered for", () => {
    const list = openCredits(
      [
        credit("a", 500, "PRIYA SHAH", "2026-12-28"),
        credit("b", 500, "A STORE", "2026-12-28"),
        credit("c", 500, "RAVI MEHTA", "2026-12-28"),
      ],
      [{ creditId: "c", spend: null }],
      null,
    );
    expect(list.map((c) => c.id)).toEqual(["a"]);
  });

  it("doesn't reopen a payment with only a few rupees left after a yes", () => {
    const got = suggestPaybacks({
      credits: [credit("c1", 22960, "PRIYA SHAH", "2026-12-28")],
      spends: [
        ...spends,
        {
          source: "bank",
          id: "tiny",
          name: "RAVI MEHTA",
          amount: 3,
          date: "2026-12-28",
        },
      ],
      paybacks: [
        {
          creditId: "c1",
          spend: { source: "card", id: "trip", amount: 22959 },
        },
      ],
      self: null,
      today,
    });
    expect(got).toEqual([]);
  });
});
