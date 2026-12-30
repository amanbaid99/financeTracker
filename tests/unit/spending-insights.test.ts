import { describe, expect, it } from "vitest";
import { loanMatches, openCredits, suggestPaybacks } from "@/lib/paybacks";
import {
  categoryAmounts,
  countedItems,
  moneyFlow,
  monthSpending,
  placesIn,
  placeName,
  prevMonth,
  toSort,
  topPlaces,
  weekRange,
  type BankSpend,
  type CardSpend,
} from "@/lib/spending";

const cards = [{ id: "a", label: "Card A" }];
const card = (
  id: string,
  amount: number,
  merchant: string,
  date: string,
): CardSpend => ({ id, cardId: "a", amount, merchant, date, category: null });
const bank = (
  id: string,
  amount: number,
  party: string,
  date: string,
): BankSpend => ({ id, amount, party, date, category: null });

const month = monthSpending(
  "2026-12",
  [
    card("trip", 22000, "MAKE MY TRIP INDIA P", "2026-12-20"),
    card("s1", 400, "SwiggyLimited", "2026-12-02"),
    card("s2", 600, "SWIGGYINSTAMARTGROCE", "2026-12-03"),
    card("s3", 300, "CAS SWIGGY", "2026-12-04"),
    card("star", 1619, "STAR BAZAAR", "2026-12-13"),
  ],
  [
    bank("auto", 80, "RAMESH KUMAR YADAV", "2026-12-05"),
    bank("friend", 6000, "SURESH PATIL", "2026-12-06"),
  ],
  cards,
);

describe("to sort", () => {
  it("lists people, Others and guesses, biggest first", () => {
    expect(toSort(month).map((i) => i.id)).toEqual(["friend", "auto"]);
  });
});

describe("places", () => {
  it("puts the many spellings of a place together", () => {
    expect(placeName("SWIGGYINSTAMARTGROCE")).toBe("Swiggy Instamart");
    expect(placeName("CAS SWIGGY")).toBe("Swiggy");
    expect(placeName("STAR BAZAAR")).toBe("STAR BAZAAR");
    const places = topPlaces(month);
    expect(places[0]).toMatchObject({ name: "MakeMyTrip", amount: 22000 });
    expect(places.find((p) => p.name === "Swiggy")).toMatchObject({
      amount: 700,
      count: 2,
    });
  });
});

describe("last month", () => {
  it("gives each category's amount and the month before", () => {
    expect(categoryAmounts(month).travel).toBe(22000);
    expect(prevMonth("2026-01")).toBe("2025-12");
  });
});

describe("loan matches", () => {
  const repayments = [
    {
      id: "r1",
      loan: "Mom",
      amount: 1619,
      date: "2026-12-13",
      note: "Starbazaar, House",
    },
    { id: "r2", loan: "Mom", amount: 500, date: "2026-12-13", note: null },
  ];
  it("matches the same amount within a day, once each", () => {
    const got = loanMatches(repayments, countedItems(month));
    expect(got.map((m) => [m.repayment.id, m.item.id])).toEqual([
      ["r1", "star"],
    ]);
  });

  it("leaves alone spends you set a category on", () => {
    const own = monthSpending(
      "2026-12",
      [
        {
          ...card("star", 1619, "STAR BAZAAR", "2026-12-13"),
          category: "groceries",
        },
      ],
      [],
      cards,
    );
    expect(loanMatches(repayments, countedItems(own))).toEqual([]);
  });
});

describe("weeks", () => {
  it("run Monday to Sunday, this week up to today", () => {
    // 30 Dec 2026 is a Wednesday.
    expect(weekRange("2026-12-30", 0)).toEqual({
      from: "2026-12-28",
      to: "2026-12-30",
    });
    expect(weekRange("2026-12-30", 1)).toEqual({
      from: "2026-12-21",
      to: "2026-12-27",
    });
  });
});

describe("splits", () => {
  const spends = [card("tix", 13676, "CAS THUMPN", "2026-12-09")];
  const split = (share: number, loan: string | null = null) =>
    new Map([["card:tix", { share, who: "Priya", loan }]]);

  it("count only your share, and the rest is owed until paid back", () => {
    const m = monthSpending(
      "2026-12",
      spends,
      [],
      cards,
      {},
      null,
      new Map(),
      split(6838),
    );
    const item = countedItems(m)[0];
    expect(item).toMatchObject({ counted: 6838, owed: 6838 });
    expect(m.total).toBe(6838);
    const back = monthSpending(
      "2026-12",
      spends,
      [],
      cards,
      {},
      null,
      new Map([["card:tix", 6838]]),
      split(6838),
    );
    expect(countedItems(back)[0]).toMatchObject({ counted: 6838, owed: 0 });
  });

  it("toward a loan is not owed back", () => {
    const m = monthSpending(
      "2026-12",
      spends,
      [],
      cards,
      {},
      null,
      new Map(),
      split(6838, "Mom"),
    );
    expect(countedItems(m)[0]).toMatchObject({ counted: 6838, owed: 0 });
  });

  it("are matched by what's owed when the friend pays", () => {
    const got = suggestPaybacks({
      credits: [
        { id: "c", amount: 6838, party: "PRIYA SHAH", date: "2026-12-12" },
      ],
      spends: [
        {
          source: "card",
          id: "tix",
          name: "CAS THUMPN",
          amount: 13676,
          date: "2026-12-09",
        },
      ],
      paybacks: [],
      self: null,
      today: "2026-12-30",
      splits: split(6838),
    });
    expect(got.map((s) => [s.amount, s.half])).toEqual([[6838, false]]);
  });
});

describe("one payment for several spends", () => {
  it("keeps what's left of a payment open", () => {
    const open = openCredits(
      [{ id: "c", amount: 1617, party: "RAVI MEHTA", date: "2026-12-10" }],
      [{ creditId: "c", spend: { source: "card", id: "a", amount: 880 } }],
      null,
    );
    expect(open.map((c) => c.left)).toEqual([737]);
    expect(
      openCredits(
        [{ id: "c", amount: 1617, party: "RAVI MEHTA", date: "2026-12-10" }],
        [{ creditId: "c", spend: null }],
        null,
      ),
    ).toEqual([]);
  });
});

describe("money flow", () => {
  it("splits money out into spending, others' share and the rest", () => {
    const m = monthSpending(
      "2026-12",
      [card("tix", 10000, "CAS THUMPN", "2026-12-09")],
      [
        bank("sip", 5000, "INDSTOCKS MF", "2026-12-10"),
        bank("me", 2000, "PRIYA SHAH", "2026-12-11"),
        bank("rent", 23000, "SURESH PATIL", "2026-12-01"),
      ].map((b) =>
        b.id === "rent" ? { ...b, category: "not_personal" as const } : b,
      ),
      cards,
      {},
      "Priya Shah",
      new Map(),
      new Map([["card:tix", { share: 4000, who: null, loan: null }]]),
    );
    const f = moneyFlow(m);
    expect(f).toMatchObject({ spending: 4000, forOthers: 6000 });
    expect(f.investments.amount).toBe(5000);
    expect(f.ownAccounts.amount).toBe(2000);
    expect(f.other.amount).toBe(23000);
    expect(f.out).toBe(40000);
  });

  it("groups a category's spends by place", () => {
    const m = monthSpending(
      "2026-12",
      [
        card("a", 400, "SwiggyLimited", "2026-12-02"),
        card("b", 300, "CAS SWIGGY", "2026-12-04"),
        card("c", 600, "ZOMATO", "2026-12-05"),
      ],
      [],
      cards,
    );
    expect(placesIn(m.items.food ?? []).map((p) => [p.name, p.amount])).toEqual(
      [
        ["Swiggy", 700],
        ["Zomato", 600],
      ],
    );
  });
});
