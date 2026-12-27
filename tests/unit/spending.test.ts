import { describe, expect, it } from "vitest";
import {
  categoryOf,
  monthSpending,
  paysACard,
  prevMonth,
  rangeNote,
  rangeSpending,
  readRange,
  spendingMonths,
  spendingDetail,
  spendingNote,
  type BankSpend,
  type CardSpend,
} from "@/lib/spending";

const cards = [
  { id: "a", label: "Card A" },
  { id: "b", label: "Card B" },
];
const card: CardSpend[] = [
  {
    cardId: "a",
    amount: 600,
    merchant: "SWIGGY BANGALORE",
    date: "2026-12-02",
  },
  { cardId: "a", amount: 300, merchant: "UBER INDIA", date: "2026-12-05" },
  { cardId: "b", amount: 100, merchant: "THESOUTHSTATION", date: "2026-12-09" },
  { cardId: "b", amount: 2000, merchant: "AMAZON PAY", date: "2026-11-20" },
];
const bank: BankSpend[] = [
  { amount: 1000, party: "MOHMMAD AAKIB", date: "2026-12-10" },
  { amount: 5000, party: "CRED CLUB", date: "2026-12-11" },
];

describe("categoryOf", () => {
  it("reads fixed words in the merchant name", () => {
    expect(categoryOf("SWIGGY BANGALORE")).toBe("food");
    expect(categoryOf("Blinkit")).toBe("groceries");
    expect(categoryOf("UBER INDIA")).toBe("travel");
    expect(categoryOf("NETFLIX.COM")).toBe("fun");
  });

  it("knows the owner's own merchants (25 Dec 2026)", () => {
    expect(categoryOf("CONFIRMTICKET")).toBe("travel");
    expect(categoryOf("MAKE MY TRIP INDIA P")).toBe("travel");
    expect(categoryOf("Vijaycanteen")).toBe("food");
    expect(categoryOf("YACHT")).toBe("food");
    expect(categoryOf("BharatConnectUtilitie")).toBe("bills");
  });

  it("matches whole words from the start, so cola isn't a cab", () => {
    expect(categoryOf("COCA COLA")).toBe("others");
    expect(categoryOf("OLA CABS")).toBe("travel");
  });

  it("finds long words inside run-together names", () => {
    expect(categoryOf("SwiggyLimited")).toBe("food");
    expect(categoryOf("BLUETOKAICOFFEEROAST")).toBe("food");
    expect(categoryOf("SWIGGYINSTAMARTGROCE")).toBe("groceries");
    expect(categoryOf("WELEMEDICALAND")).toBe("health");
    expect(categoryOf("BHARAT PETROLEUM CORPO")).toBe("travel");
  });

  it("is Others when nothing matches", () => {
    expect(categoryOf("THESOUTHSTATION")).toBe("others");
    expect(categoryOf(null)).toBe("others");
  });
});

describe("monthSpending", () => {
  const m = monthSpending("2026-12", card, bank, cards);

  it("adds card spends and UPI, leaving out card bill payments", () => {
    expect(paysACard("CRED CLUB")).toBe(true);
    expect(paysACard("MOHMMAD AAKIB")).toBe(false);
    expect(m.total).toBe(2000);
    expect(m.cards).toBe(1000);
    expect(m.upi).toBe(1000);
  });

  it("splits by category and by card, largest first, adding up to 100", () => {
    expect(m.byCategory.map((s) => [s.key, s.amount, s.pct])).toEqual([
      ["upi", 1000, 50],
      ["food", 600, 30],
      ["travel", 300, 15],
      ["others", 100, 5],
    ]);
    expect(m.byCard.map((s) => [s.label, s.amount, s.pct])).toEqual([
      ["Card A", 900, 90],
      ["Card B", 100, 10],
    ]);
  });

  it("lists every spend in each category, newest first", () => {
    expect(m.items.others).toEqual([
      {
        name: "THESOUTHSTATION",
        date: "2026-12-09",
        amount: 100,
        card: "Card B",
        tagged: false,
      },
    ]);
    expect(m.items.upi).toEqual([
      {
        name: "MOHMMAD AAKIB",
        date: "2026-12-10",
        amount: 1000,
        card: null,
        tagged: false,
      },
    ]);
    const two = monthSpending(
      "2026-12",
      [
        ...card,
        { cardId: "a", amount: 50, merchant: "ZOMATO", date: "2026-12-08" },
      ],
      [],
      cards,
    );
    expect(two.items.food?.map((i) => [i.name, i.date])).toEqual([
      ["ZOMATO", "2026-12-08"],
      ["SWIGGY BANGALORE", "2026-12-02"],
    ]);
  });

  it("is empty for a month with nothing", () => {
    const none = monthSpending("2026-10", card, bank, cards);
    expect(none.total).toBe(0);
    expect(none.byCategory).toEqual([]);
  });
});

describe("months and notes", () => {
  it("lists only months with spends, newest first", () => {
    expect(spendingMonths(card, bank)).toEqual(["2026-12", "2026-11"]);
    expect(prevMonth("2026-01")).toBe("2025-12");
  });

  it("says where most went and compares with last month", () => {
    const dec = monthSpending("2026-12", card, bank, cards);
    const nov = monthSpending("2026-11", card, bank, cards);
    expect(spendingNote(dec, nov, "2026-12-21")).toBe(
      "₹2,000 spent so far. Most went to UPI (50%). Already the same as all of November.",
    );
    expect(spendingNote(dec, nov, "2027-01-05")).toBe(
      "₹2,000 spent. Most went to UPI (50%). Same as November.",
    );
    // Under the big number: the same without the total.
    expect(spendingDetail(dec, nov, "2027-01-05")).toBe(
      "Most went to UPI (50%). Same as November.",
    );
    expect(
      spendingDetail(
        monthSpending("2027-03", card, bank, cards),
        null,
        "2027-03-02",
      ),
    ).toBe("Nothing spent this month yet.");
  });
});

describe("picked dates", () => {
  it("counts both end days, across months, and skips card bill payments", () => {
    const r = rangeSpending("2026-11-20", "2026-12-05", card, bank, cards);
    expect(r.total).toBe(2900);
    const d = rangeSpending("2026-12-10", "2026-12-11", card, bank, cards);
    expect(d.total).toBe(1000);
    expect(d.upi).toBe(1000);
  });

  it("reads the dates, swaps them, and stops at today", () => {
    const today = "2026-12-27";
    expect(readRange("2026-12-01", "2026-12-15", today)).toEqual({
      from: "2026-12-01",
      to: "2026-12-15",
    });
    expect(readRange("2026-12-15", "2026-12-01", today)).toEqual({
      from: "2026-12-01",
      to: "2026-12-15",
    });
    expect(readRange("2026-12-01", "2027-01-10", today)?.to).toBe(today);
    expect(readRange("2026-02-30", "2026-03-01", today)).toBeNull();
    expect(readRange("2026-12-01", undefined, today)).toBeNull();
    expect(readRange("soon", "2026-12-01", today)).toBeNull();
  });

  it("says how many days and the daily average", () => {
    const r = rangeSpending("2026-12-01", "2026-12-10", card, bank, cards);
    expect(rangeNote(r, "2026-12-01", "2026-12-10")).toBe(
      "10 days, about ₹200 a day. Most went to UPI (50%).",
    );
  });
});

describe("your own categories", () => {
  it("moves every spend from a tagged merchant, whatever the fixed words say", () => {
    const tags = { thesouthstation: "food", "uber india": "fun" } as const;
    const m = monthSpending("2026-12", card, bank, cards, { ...tags });
    expect(m.items.others).toBeUndefined();
    expect(m.items.food?.map((i) => [i.name, i.tagged])).toEqual([
      ["THESOUTHSTATION", true],
      ["SWIGGY BANGALORE", false],
    ]);
    expect(m.byCategory.find((c) => c.key === "fun")?.amount).toBe(300);
    expect(m.byCategory.find((c) => c.key === "travel")).toBeUndefined();
  });
});
