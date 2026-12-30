import { describe, expect, it } from "vitest";
import { afterPayment, loanView, type Loan } from "@/lib/loans";

const TODAY = "2026-10-31";
const loan = (over: Partial<Loan> = {}): Loan => ({
  id: "l1",
  name: "Personal",
  type: "personal",
  cardId: null,
  principal: 300000,
  takenOn: "2025-08-01",
  ratePct: 12,
  emi: 10000,
  monthsLeft: null,
  totalEmis: 36,
  emiDay: 5,
  billDay: null,
  firstEmi: null,
  outstanding: 200000,
  asOf: "2026-10-05",
  foreclosurePct: null,
  foreclosureGst: true,
  payments: [],
  goal: null,
  ...over,
});

describe("loan view", () => {
  it("moves to the next EMI when this one was paid early", () => {
    const v = loanView(
      loan({
        payments: [
          { dueDate: "2026-11-05", amount: 10000, paidOn: "2026-10-20" },
        ],
      }),
      TODAY,
    );
    expect(v.next?.date).toBe("2026-12-05");
  });

  it("shows what's repaid against the amount withdrawn, and the next EMI", () => {
    const v = loanView(loan(), TODAY);
    expect(v.state.balance).toBe(200000);
    expect(v.repaid).toBe(100000);
    expect(v.progress).toBeCloseTo(1 / 3);
    expect(v.next).toMatchObject({
      date: "2026-11-05",
      amount: 10000,
      label: "due in 5 days",
    });
    expect(v.emisLine).toMatch(/of 36 scheduled EMIs elapsed$/);
  });

  it("asks about an EMI from the last week that isn't marked paid", () => {
    const v = loanView(loan({ asOf: "2026-09-27", emiDay: 28 }), TODAY);
    expect(v.next).toMatchObject({
      date: "2026-10-28",
      label: "overdue by 3 days",
      tone: "danger",
    });
  });

  it("marking an EMI paid takes it off and moves on to the next one", () => {
    const l = loan();
    const after = afterPayment(l, "2026-11-05");
    expect(after.asOf).toBe("2026-11-05");
    expect(after.outstanding).toBe(Math.round(200000 * 1.01 - 10000));
    const v = loanView(
      {
        ...l,
        ...after,
        payments: [{ dueDate: "2026-11-05", amount: 10000, paidOn: TODAY }],
      },
      TODAY,
    );
    expect(v.state.balance).toBe(after.outstanding);
    expect(v.next?.date).toBe("2026-12-05");
  });
});

describe("repaid bar", () => {
  it("uses the amount borrowed when it's saved", async () => {
    const { repaidBar } = await import("@/lib/loans");
    const v = loanView(loan(), TODAY);
    expect(repaidBar(v, [])).toEqual({ repaid: v.repaid, of: 300000 });
  });

  it("a loan with no EMI counts from the balance before its logged payments", async () => {
    const { repaidBar } = await import("@/lib/loans");
    const v = loanView(
      loan({
        principal: null,
        emi: null,
        totalEmis: null,
        ratePct: 0,
        outstanding: 64881,
        asOf: TODAY,
      }),
      TODAY,
    );
    const paid = [
      { loanId: "l1", amount: 2000 },
      { loanId: "l1", amount: 119 },
      { loanId: "other", amount: 5000 },
    ];
    expect(repaidBar(v, paid)).toEqual({ repaid: 2119, of: 67000 });
    // Nothing logged yet: no bar.
    expect(repaidBar(v, [])).toBeNull();
  });
});
