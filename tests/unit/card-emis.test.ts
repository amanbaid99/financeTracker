import { describe, expect, it } from "vitest";
import {
  cardEmiRate,
  cardEmiStart,
  cardEmis,
  cardEmiView,
  emisAhead,
} from "@/lib/card-emis";
import { unbilledSpend, type Card } from "@/lib/cards";
import { loanView, type Loan } from "@/lib/loans";
import { moneyStatus } from "@/lib/money-status";

// A real card EMI: ₹25,899 at 17% for 6 months, first EMI on 25 Nov 2026.
const emi = (over: Partial<Loan> = {}): Loan => ({
  id: "e1",
  name: "Phone",
  type: "card",
  cardId: "sbi",
  principal: 25899,
  takenOn: null,
  ratePct: cardEmiRate(25899, 4509, 6)!,
  emi: 4509,
  monthsLeft: 6,
  totalEmis: 6,
  emiDay: 25,
  billDay: null,
  firstEmi: "2026-11-25",
  outstanding: 25899,
  asOf: cardEmiStart("2026-11-25"),
  foreclosurePct: null,
  foreclosureGst: true,
  payments: [],
  goal: null,
  ...over,
});
const card = (over: Partial<Card> = {}): Card => ({
  id: "sbi",
  label: "SBI",
  annualFee: null,
  yearStart: null,
  rewards: null,
  benefits: [],
  bestFor: [],
  milestones: [],
  bills: [],
  ...over,
});

describe("card EMIs", () => {
  it("works the rate back from the bank's EMI, so the last EMI clears it", () => {
    // The bank quotes 17% but its EMI (₹4,508.57) fits about 15.1% a month.
    const rate = cardEmiRate(25899, 4509, 6)!;
    expect(rate).toBeGreaterThan(15);
    expect(rate).toBeLessThan(15.3);
    expect(cardEmiRate(12000, 2000, 6)).toBe(0);
    expect(cardEmiRate(12000, 1900, 6)).toBeNull();
  });

  it("counts billed EMIs and the principal not billed yet", () => {
    expect(cardEmiView(emi(), "2026-11-24")).toMatchObject({
      billed: 0,
      ahead: 25899,
      nextOn: "2026-11-25",
    });
    const dec = cardEmiView(emi(), "2026-12-06")!;
    expect(dec).toMatchObject({ billed: 1, total: 6, nextOn: "2026-12-25" });
    // About ₹21,716 of the ₹25,899 is still to be billed.
    expect(dec.ahead).toBeGreaterThan(21700);
    expect(dec.ahead).toBeLessThan(21730);
    expect(cardEmiView(emi(), "2026-12-25")!.billed).toBe(2);
    expect(cardEmiView(emi(), "2027-04-25")).toMatchObject({
      billed: 6,
      ahead: 0,
      nextOn: null,
    });
  });

  it("matches the loan balance net worth counts", () => {
    for (const day of ["2026-12-06", "2027-02-01", "2027-05-01"])
      expect(loanView(emi(), day).state.balance).toBe(
        cardEmiView(emi(), day)!.ahead,
      );
  });

  it("lists only running EMIs on that card", () => {
    const loans = [
      emi(),
      emi({ id: "e2", cardId: "other" }),
      emi({ id: "e3", cardId: null, type: "personal" }),
    ];
    expect(cardEmis(loans, "sbi", "2026-12-06").map((v) => v.loan.id)).toEqual([
      "e1",
    ]);
    expect(emisAhead(loans, "sbi", "2027-05-01")).toBe(0);
  });

  it("leaves EMIs not billed yet out of Overall and unbilled spend", () => {
    const ahead = emisAhead([emi()], "sbi", "2026-12-06");
    const c = card({
      outstanding: 60000,
      outstandingOn: "2026-12-06",
      emisAhead: ahead,
      bills: [
        {
          id: "b",
          month: "2026-11-01",
          amount: 20000,
          dueDate: "2026-12-15",
          paid: false,
          note: null,
        },
      ],
    });
    const s = moneyStatus({
      cards: [c],
      loans: [emi()],
      bank: 10000,
      today: "2026-12-06",
    });
    expect(s.emisAhead).toBe(ahead);
    expect(s.afterAll).toBe(10000 - (60000 - ahead));
    expect(unbilledSpend(c)!.amount).toBe(60000 - 20000 - ahead);
  });

  it("never takes a card below its unpaid bills", () => {
    const c = card({
      outstanding: 25000,
      outstandingOn: "2026-12-06",
      emisAhead: 21757,
      bills: [
        {
          id: "b",
          month: "2026-11-01",
          amount: 20000,
          dueDate: null,
          paid: false,
          note: null,
        },
      ],
    });
    const s = moneyStatus({
      cards: [c],
      loans: [],
      bank: 0,
      today: "2026-12-06",
    });
    expect(s.afterAll).toBe(-20000);
    expect(s.emisAhead).toBe(5000);
  });

  it("ignores EMIs when no outstanding is typed", () => {
    const s = moneyStatus({
      cards: [card({ emisAhead: 21757 })],
      loans: [],
      bank: 0,
      today: "2026-12-06",
    });
    expect(s.afterAll).toBeNull();
    expect(s.emisAhead).toBe(0);
  });
});
