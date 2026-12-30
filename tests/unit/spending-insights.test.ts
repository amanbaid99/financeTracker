import { describe, expect, it } from "vitest";
import { loanMatches } from "@/lib/paybacks";
import {
  bigLimit,
  categoryAmounts,
  countedItems,
  monthSpending,
  oneOffs,
  personalCheck,
  placeName,
  prevMonth,
  toSort,
  topPlaces,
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

describe("big one-offs", () => {
  it("are single spends of a tenth of Personal or more, at least ₹2,000", () => {
    expect(bigLimit(35000)).toBe(3500);
    expect(bigLimit(10000)).toBe(2000);
    expect(bigLimit(null)).toBe(5000);
    const big = oneOffs(month, 3500);
    expect(big.list.map((i) => i.id)).toEqual(["trip", "friend"]);
    expect(big.total).toBe(28000);
  });

  it("don't push Personal up when everyday spending fits", () => {
    const c = personalCheck(month, 20000, "2026-12-31");
    expect(c.over).toBeGreaterThan(0);
    expect(c.everyday).toBe(month.total - 28000);
    expect(c).toMatchObject({ raise: false, oneOffCount: 2 });
    expect(c.advice).toMatch(
      /inside Personal\. The rest came from 2 big one-offs/,
    );
  });

  it("forecast the month from everyday spending, plus the one-offs", () => {
    const c = personalCheck(month, 40000, "2026-12-10");
    // Everyday ₹2,999 over 10 days, over 31 days, plus ₹28,000.
    expect(c.forecast).toBe(Math.round((2999 * 31) / 10) + 28000);
    expect(personalCheck(month, 40000, "2026-12-03").forecast).toBeNull();
  });
});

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
