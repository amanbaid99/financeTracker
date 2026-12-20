import { describe, expect, it } from "vitest";
import { billDueDate, moneyStatus } from "@/lib/money-status";
import type { Card } from "@/lib/cards";
import type { Loan } from "@/lib/loans";

const today = "2026-12-03";
const card = (
  id: string,
  bills: Card["bills"],
  over: Partial<Card> = {},
): Card => ({
  id,
  label: `Card ${id}`,
  annualFee: null,
  yearStart: null,
  rewards: null,
  benefits: [],
  bestFor: [],
  milestones: [],
  bills,
  ...over,
});
const bill = (
  id: string,
  amount: number,
  paid = false,
  dueDate: string | null = null,
) => ({
  id,
  month: "2026-11-01",
  amount,
  dueDate,
  paid,
  note: null,
});
const loan = (over: Partial<Loan> = {}): Loan => ({
  id: "l1",
  name: "Personal loan",
  type: "personal",
  cardId: null,
  principal: 300000,
  takenOn: "2025-08-01",
  ratePct: 12,
  emi: 15015,
  monthsLeft: null,
  totalEmis: 36,
  emiDay: 5,
  billDay: null,
  firstEmi: null,
  outstanding: 200000,
  asOf: "2026-11-05",
  foreclosurePct: null,
  foreclosureGst: true,
  payments: [],
  goal: null,
  ...over,
});

describe("bill due date", () => {
  it("is the first due day after the statement date", () => {
    expect(billDueDate("2026-11", 20, 8)).toBe("2026-12-08");
    expect(billDueDate("2026-11", 2, 22)).toBe("2026-11-22");
    expect(billDueDate("2026-12", 25, 12)).toBe("2027-01-12");
  });
  it("keeps to short months and needs a due day", () => {
    expect(billDueDate("2027-01", 10, 31)).toBe("2027-01-31");
    expect(billDueDate("2027-01", 31, 30)).toBe("2027-02-28");
    expect(billDueDate("2026-11", 20, null)).toBeNull();
  });
});

describe("money status", () => {
  it("matches the sheet: unpaid bills and this month's EMI against the bank", () => {
    const s = moneyStatus({
      cards: [
        card("a", [bill("a1", 68186), bill("a0", 50000, true)], {
          statementDay: 20,
          dueDay: 8,
        }),
        card("b", [bill("b1", 48642, false, "2026-12-20")]),
      ],
      loans: [loan()],
      bank: 72810,
      today,
    });
    expect(s.payables.map((p) => [p.name, p.amount, p.due])).toEqual([
      ["Personal loan", 15015, "2026-12-05"],
      ["Card a", 68186, "2026-12-08"],
      ["Card b", 48642, "2026-12-20"],
    ]);
    expect(s.toPay).toBe(131843);
    expect(s.status).toBe(72810 - 131843);
  });

  it("drops a paid EMI until next month and leaves out loans on a card", () => {
    const paid = loan({
      payments: [
        { dueDate: "2026-12-05", amount: 15015, paidOn: "2026-12-02" },
      ],
    });
    const onCard = loan({ id: "l2", cardId: "a" });
    const s = moneyStatus({
      cards: [],
      loans: [paid, onCard],
      bank: null,
      today,
    });
    expect(s.payables).toEqual([]);
    expect(s.status).toBe(0);
  });

  it("puts bills without a due date last and counts a missing bank as zero", () => {
    const s = moneyStatus({
      cards: [
        card("a", [bill("a1", 1000)]),
        card("b", [bill("b1", 2000, false, "2026-12-10")]),
      ],
      loans: [],
      bank: null,
      today,
    });
    expect(s.payables.map((p) => p.id)).toEqual(["b1", "a1"]);
    expect(s.status).toBe(-3000);
  });

  it("adds money owed to you to Credit and other things to pay to Debit", () => {
    const s = moneyStatus({
      cards: [],
      loans: [],
      bank: 72810,
      items: [
        {
          id: "f",
          kind: "owed_to_me",
          label: "Friend",
          amount: 5000,
          due: null,
        },
        {
          id: "r",
          kind: "owed_to_me",
          label: "Refund",
          amount: 2000,
          due: "2026-12-10",
        },
        {
          id: "p",
          kind: "to_pay",
          label: "Rent share",
          amount: 15000,
          due: "2026-12-05",
        },
      ],
      today,
    });
    expect(s.owed.map((i) => i.id)).toEqual(["r", "f"]);
    expect(s.credit).toBe(79810);
    expect(s.payables.map((p) => [p.kind, p.name, p.detail])).toEqual([
      ["item", "Rent share", "To pay"],
    ]);
    // This month is bank minus what's due: money owed to you isn't counted.
    expect(s.status).toBe(72810 - 15000);
  });
});

describe("card bills and outstanding", () => {
  const card = (id: string, extra: Partial<Card>): Card => ({
    id,
    label: id,
    annualFee: null,
    yearStart: null,
    rewards: null,
    benefits: [],
    bestFor: [],
    milestones: [],
    bills: [],
    statementDay: 20,
    dueDay: 8,
    ...extra,
  });
  const bill = (id: string, month: string, amount: number, paid = false) => ({
    id,
    month,
    amount,
    dueDate: null,
    paid,
    note: null,
  });
  it("totals unpaid bills for the big number, and uses outstanding for After all card dues", () => {
    const s = moneyStatus({
      cards: [
        card("a", {
          bills: [bill("b1", "2026-11-01", 40000)],
          outstanding: 55000,
          outstandingOn: "2026-12-03",
        }),
        card("b", {
          bills: [
            bill("b2", "2026-11-01", 10000),
            bill("b3", "2026-10-01", 5000, true),
          ],
        }),
      ],
      loans: [],
      bank: 100000,
      items: [
        { id: "i", kind: "to_pay", label: "Rent", amount: 2000, due: null },
      ],
      today: "2026-12-03",
    });
    expect(s.bills).toEqual({
      total: 50000,
      count: 2,
      nextDue: "2026-12-08",
      late: false,
    });
    expect(s.byCard.a).toEqual({ unpaid: 40000, nextDue: "2026-12-08" });
    expect(s.status).toBe(100000 - 52000);
    // Card a counts its outstanding (55000), card b its unpaid bill.
    expect(s.afterAll).toBe(100000 - 55000 - 10000 - 2000);
  });
  it("leaves After all card dues out until an outstanding is typed", () => {
    const s = moneyStatus({
      cards: [card("a", {})],
      loans: [],
      bank: 1000,
      today: "2026-12-03",
    });
    expect(s.afterAll).toBeNull();
    expect(s.bills.total).toBe(0);
  });
});

describe("could you clear every card today", () => {
  it("is the bank minus everything on cards minus other bills; money owed to you isn't counted", () => {
    const s = moneyStatus({
      cards: [
        card("a", [bill("a1", 20000)], {
          outstanding: 50000,
          outstandingOn: today,
        }),
        card("b", [bill("b1", 8000)]),
      ],
      loans: [loan({ emiDay: 10 })],
      bank: 100000,
      items: [
        {
          id: "o",
          kind: "owed_to_me",
          label: "Friend",
          amount: 19461,
          due: null,
        },
        { id: "t", kind: "to_pay", label: "Rent", amount: 12000, due: null },
      ],
      today,
    });
    // Card a: the 50,000 outstanding (bill inside it). Card b: its bill.
    expect(s.cardsOwed).toBe(58000);
    // EMI 15,015 and rent 12,000. Card bills aren't counted twice.
    expect(s.otherBills).toBe(27015);
    expect(s.clear).toBe(100000 - 58000 - 27015);
    expect(s.comingBack).toBe(19461);
  });

  it("leaves card EMIs not billed yet out of what's on the cards", () => {
    const s = moneyStatus({
      cards: [
        card("a", [], {
          outstanding: 200000,
          outstandingOn: today,
          emisAhead: 170000,
        }),
      ],
      loans: [],
      bank: 40000,
      today,
    });
    expect(s.cardsOwed).toBe(30000);
    expect(s.clear).toBe(10000);
    expect(s.emisAhead).toBe(170000);
  });

  it("lists what's left of a no-EMI loan's monthly plan, counting this month's payments", () => {
    const mom = loan({
      id: "m",
      name: "Mom",
      type: "other",
      emi: null,
      emiDay: null,
      outstanding: 58765,
      monthlyPlan: 15000,
    });
    const s = moneyStatus({
      cards: [],
      loans: [mom],
      bank: 50000,
      repayments: [
        { loanId: "m", amount: 3577, date: "2026-12-02" },
        { loanId: "m", amount: 500, date: "2026-11-28" },
      ],
      today,
    });
    const row = s.payables.find((p) => p.kind === "plan")!;
    expect(row.amount).toBe(15000 - 3577);
    expect(row.detail).toBe("₹3,577 of ₹15,000 paid");
    expect(row.due).toBe("2026-12-31");
    expect(s.otherBills).toBe(11423);
    expect(s.clear).toBe(50000 - 11423);

    // Done for the month, or nearly paid off: nothing more than what's owed.
    const done = moneyStatus({
      cards: [],
      loans: [mom],
      bank: 0,
      repayments: [{ loanId: "m", amount: 15000, date: "2026-12-01" }],
      today,
    });
    expect(done.payables).toHaveLength(0);
    const last = moneyStatus({
      cards: [],
      loans: [{ ...mom, outstanding: 4000 }],
      bank: 0,
      today,
    });
    expect(last.payables[0].amount).toBe(4000);
  });
});
