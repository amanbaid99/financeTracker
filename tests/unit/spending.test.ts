import { describe, expect, it } from "vitest";
import {
  autoCategory,
  categorize,
  looksLikePerson,
  monthSpending,
  paysACard,
  personalCheck,
  personalFor,
  rangeNote,
  rangeSpending,
  readRange,
  weekRange,
  wordCategory,
  type BankSpend,
  type CardSpend,
} from "@/lib/spending";

const cards = [
  { id: "a", label: "Card A" },
  { id: "b", label: "Card B" },
];
const cardSpend = (
  id: string,
  cardId: string,
  amount: number,
  merchant: string,
  date: string,
): CardSpend => ({ id, cardId, amount, merchant, date, category: null });
const bankSpend = (
  id: string,
  amount: number,
  party: string,
  date: string,
): BankSpend => ({ id, amount, party, date, category: null });

const card: CardSpend[] = [
  cardSpend("c1", "a", 600, "SWIGGY BANGALORE", "2026-12-02"),
  cardSpend("c2", "a", 300, "UBERINDIASYSTEMSPRIV", "2026-12-05"),
  cardSpend("c3", "b", 900, "MAKE MY TRIP INDIA P", "2026-12-09"),
  cardSpend("c4", "b", 2000, "AMAZON PAY", "2026-11-20"),
];
const bank: BankSpend[] = [
  bankSpend("b1", 80, "RAMESH KUMAR YADAV", "2026-12-10"),
  bankSpend("b2", 1500, "SURESH PATIL", "2026-12-10"),
  bankSpend("b3", 5000, "CRED CLUB", "2026-12-11"),
  bankSpend("b4", 10000, "INDmoney", "2026-12-12"),
  bankSpend("b5", 60, "MMRDA", "2026-12-13"),
];

describe("wordCategory", () => {
  it("reads fixed words in the name", () => {
    expect(wordCategory("SWIGGY BANGALORE")).toBe("food");
    expect(wordCategory("Blinkit")).toBe("groceries");
    expect(wordCategory("NETFLIX.COM")).toBe("fun");
    expect(wordCategory("BharatConnectUtilitie")).toBe("bills");
  });

  it("splits daily travel from trips (owner, 30 Dec 2026)", () => {
    expect(wordCategory("UBERINDIASYSTEMSPRIV")).toBe("daily_travel");
    expect(wordCategory("OLA CABS")).toBe("daily_travel");
    expect(wordCategory("MMRDA")).toBe("daily_travel");
    expect(wordCategory("BHARAT PETROLEUM CORPO")).toBe("daily_travel");
    expect(wordCategory("MAKE MY TRIP INDIA P")).toBe("travel");
    expect(wordCategory("IBIBO GROUP PVT LTD")).toBe("travel");
    expect(wordCategory("CONFIRMTICKET")).toBe("travel");
  });

  it("knows money that isn't Personal spending", () => {
    expect(wordCategory("INDmoney")).toBe("not_personal");
    expect(wordCategory("INDSTOCKS MF")).toBe("not_personal");
  });

  it("matches short words only from the start of a word", () => {
    expect(wordCategory("COCA COLA")).toBeNull();
    expect(wordCategory("SwiggyLimited")).toBe("food");
    expect(wordCategory("SWIGGYINSTAMARTGROCE")).toBe("groceries");
    expect(wordCategory("THESOUTHSTATION")).toBe("food");
    expect(wordCategory(null)).toBeNull();
  });
});

describe("looksLikePerson", () => {
  it("is a few words of letters with no business words", () => {
    expect(looksLikePerson("RAMESH KUMAR YADAV")).toBe(true);
    expect(looksLikePerson("Mr ABDUL QUADIR")).toBe(true);
    expect(looksLikePerson("MD. SALIM")).toBe(true);
    expect(looksLikePerson("MMRDA")).toBe(false);
    expect(looksLikePerson("IDUDE FOODS LLP")).toBe(false);
    expect(looksLikePerson("PRIYA SHAH JT1")).toBe(false);
  });
});

describe("autoCategory", () => {
  it("guesses small UPI to a person is Daily travel, bigger Paid to people", () => {
    expect(autoCategory("RAMESH KUMAR YADAV", 80, true)).toEqual({
      category: "daily_travel",
      how: "guess",
    });
    expect(autoCategory("RAMESH KUMAR YADAV", 100, true).category).toBe(
      "daily_travel",
    );
    // Above ₹100 it's for you to sort (owner, 31 Dec 2026).
    expect(autoCategory("RAMESH KUMAR YADAV", 150, true).category).toBe(
      "people",
    );
    expect(autoCategory("SURESH PATIL", 1500, true)).toEqual({
      category: "people",
      how: "guess",
    });
    // UPI to your own name is money to your own account.
    expect(autoCategory("Priya  shah", 5000, true, "PRIYA SHAH")).toEqual({
      category: "not_personal",
      how: "self",
    });
    // A card spend to a name isn't guessed.
    expect(autoCategory("SURESH PATIL", 80, false)).toEqual({
      category: "others",
      how: "none",
    });
  });
});

describe("categorize", () => {
  it("uses yours for the spend, then the payee's, then the app's", () => {
    const s = {
      name: "SURESH PATIL",
      amount: 1500,
      bank: true,
      own: null,
    };
    expect(categorize(s, {}).category).toBe("people");
    expect(categorize(s, { "suresh patil": "bills" })).toEqual({
      category: "bills",
      how: "payee",
    });
    expect(
      categorize({ ...s, own: "health" }, { "suresh patil": "bills" }),
    ).toEqual({ category: "health", how: "spend" });
    // Payee keys ignore case and extra spaces.
    expect(
      categorize({ ...s, name: " Suresh  Patil " }, { "suresh patil": "fun" })
        .category,
    ).toBe("fun");
  });
});

describe("monthSpending", () => {
  const m = monthSpending("2026-12", card, bank, cards);

  it("adds card spends and UPI, leaving out card bills and Not personal", () => {
    expect(paysACard("CRED CLUB")).toBe(true);
    expect(paysACard("HDFC CREDIT CARD")).toBe(true);
    expect(paysACard("SBI CARDS AND PAYMENT SERVICES")).toBe(true);
    // A shop that sells cards is spending (31 Dec 2026).
    expect(paysACard("ARCHIES GREETING CARDS")).toBe(false);
    expect(paysACard("MOONPIG CARDS")).toBe(false);
    expect(paysACard("SURESH PATIL")).toBe(false);
    expect(m.notPersonal).toBe(10000);
    expect(m.cards).toBe(1800);
    expect(m.upi).toBe(80 + 1500 + 60);
    expect(m.total).toBe(1800 + 1640);
    expect(m.byCategory.map((s) => s.key)).not.toContain("not_personal");
    expect(m.items.not_personal?.map((i) => i.name)).toEqual(["INDmoney"]);
  });

  it("splits by category with whole percents adding up to 100", () => {
    expect(m.byCategory.reduce((s, c) => s + c.pct, 0)).toBe(100);
    const by = Object.fromEntries(m.byCategory.map((c) => [c.key, c.amount]));
    expect(by).toEqual({
      people: 1500,
      travel: 900,
      food: 600,
      daily_travel: 300 + 80 + 60,
    });
  });

  it("counts wants, needs and not sorted", () => {
    expect(m.kinds).toEqual({ want: 1500, need: 440, unsure: 1500 });
  });

  it("marks guesses and people on each spend", () => {
    const auto = m.items.daily_travel?.find((i) => i.id === "b1");
    expect(auto).toMatchObject({ how: "guess", person: true, card: null });
    const uber = m.items.daily_travel?.find((i) => i.id === "c2");
    expect(uber).toMatchObject({ how: "words", card: "Card A" });
  });

  it("keeps a spend's own category over everything", () => {
    const own = monthSpending(
      "2026-12",
      card,
      bank.map((b) => (b.id === "b4" ? { ...b, category: "shopping" } : b)),
      cards,
    );
    expect(own.notPersonal).toBe(0);
    expect(own.kinds.want).toBe(1500 + 10000);
  });

  it("splits by card, leaving UPI out", () => {
    expect(m.byCard.map((c) => [c.label, c.amount])).toEqual([
      ["Card A", 900],
      ["Card B", 900],
    ]);
  });
});

describe("months and ranges", () => {
  it("reads a date range, swapped and capped at today", () => {
    expect(readRange("2026-12-20", "2026-12-01", "2026-12-15")).toEqual({
      from: "2026-12-01",
      to: "2026-12-15",
    });
    expect(readRange("2026-02-30", "2026-03-01", "2026-12-15")).toBeNull();
    const r = rangeSpending("2026-12-01", "2026-12-10", card, bank, cards);
    expect(r.total).toBe(600 + 300 + 900 + 80 + 1500);
    expect(rangeNote(r, "2026-12-01", "2026-12-10")).toMatch(
      /^10 days, about ₹338 a day\. Most went to Paid to people \(\d+%\)\.$/,
    );
  });
});

describe("weeks", () => {
  it("runs Monday to Sunday, this week up to today", () => {
    // 30 Dec 2026 is a Wednesday.
    expect(weekRange("2026-12-30", 0)).toEqual({
      from: "2026-12-28",
      to: "2026-12-30",
    });
    expect(weekRange("2026-12-30", 1)).toEqual({
      from: "2026-12-21",
      to: "2026-12-27",
    });
    expect(weekRange("2026-12-28", 0).from).toBe("2026-12-28");
    expect(personalFor(31000, "2026-12-21", "2026-12-27")).toBe(7000);
  });
});

describe("personalCheck", () => {
  const month = (want: number, need: number, unsure: number) => ({
    ...monthSpending("2026-12", [], [], cards),
    total: want + need + unsure,
    kinds: { want, need, unsure },
  });

  it("shows what's left, and warns when ahead of the month", () => {
    const ok = personalCheck(month(1000, 1000, 0), 30000, "2026-12-15");
    expect(ok).toMatchObject({ over: -28000, tone: "success", raise: false });
    expect(ok.headline).toBe("₹28,000 left");
    const fast = personalCheck(month(10000, 10000, 0), 30000, "2026-12-15");
    expect(fast.tone).toBe("warning");
    expect(fast.advice).toMatch(/about ₹14,516/);
  });

  it("keeps Personal when wants can cover the overspend", () => {
    const c = personalCheck(month(12000, 20000, 1000), 30000, "2026-12-31");
    expect(c).toMatchObject({ over: 3000, tone: "danger", raise: false });
    expect(c.advice).toMatch(/Cutting ₹3,000 from them covers it/);
  });

  it("says to raise Personal when it's mostly needs", () => {
    const c = personalCheck(month(1000, 35000, 0), 30000, "2026-12-31");
    expect(c).toMatchObject({ over: 6000, raise: true });
    expect(c.advice).toMatch(/raise Personal by about ₹5,000/);
  });

  it("asks to sort first when most of it isn't sorted", () => {
    const c = personalCheck(month(1000, 1000, 31000), 30000, "2026-12-31");
    expect(c.raise).toBe(false);
    expect(c.advice).toMatch(/isn't sorted yet/);
  });
});
