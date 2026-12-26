import { describe, expect, it } from "vitest";
import {
  emiDateIn,
  emisBetween,
  lastEmiOnOrBefore,
  nextEmiAfter,
} from "@/lib/dates";
import {
  balanceAfter,
  emiFor,
  foreclosureRate,
  interestSavedIfClosedAt,
  loanState,
  monthsToClose,
  prepayment,
} from "@/lib/loan";

const TODAY = "2026-10-25";

describe("loan maths", () => {
  it("matches a standard EMI: 10 lakh at 9% for 10 years", () => {
    expect(emiFor(1_000_000, 9, 120)).toBe(12_668);
    expect(monthsToClose(1_000_000, 9, 12_668)).toBe(120);
    expect(balanceAfter(1_000_000, 9, 12_668, 120)).toBeLessThan(50);
    expect(monthsToClose(1_000_000, 9, 7_000)).toBeNull(); // doesn't cover interest
    expect(monthsToClose(12_000, 0, 1_000)).toBe(12);
  });

  it("splits this month's EMI and rolls the balance forward from the date entered", () => {
    const fresh = loanState(
      {
        outstanding: 1_000_000,
        emi: 12_668,
        ratePct: 9,
        monthsLeft: null,
        asOf: TODAY,
      },
      TODAY,
    );
    expect(fresh.interestThisMonth).toBe(7_500);
    expect(fresh.principalThisMonth).toBe(5_168);
    expect(fresh.monthsLeft).toBe(120);
    expect(fresh.endDate).toBe("2036-10-25");
    expect(fresh.interestLeft).toBeGreaterThan(510_000);
    expect(fresh.interestLeft).toBeLessThan(521_000);

    // Six EMIs later the balance has dropped on its own.
    const later = loanState(
      {
        outstanding: 1_000_000,
        emi: 12_668,
        ratePct: 9,
        monthsLeft: null,
        asOf: "2026-04-25",
      },
      TODAY,
    );
    expect(later.balance).toBe(
      Math.round(balanceAfter(1_000_000, 9, 12_668, 6)),
    );
    expect(later.monthsLeft).toBe(114);
  });

  it("works out the EMI from months left", () => {
    const s = loanState(
      {
        outstanding: 1_000_000,
        emi: null,
        ratePct: 9,
        monthsLeft: 120,
        asOf: TODAY,
      },
      TODAY,
    );
    expect(s.emi).toBe(12_668);
  });

  it("counts interest saved by closing early", () => {
    const s = loanState(
      {
        outstanding: 1_000_000,
        emi: 12_668,
        ratePct: 9,
        monthsLeft: null,
        asOf: TODAY,
      },
      TODAY,
    );
    expect(interestSavedIfClosedAt(s, 0)).toBe(s.interestLeft);
    expect(interestSavedIfClosedAt(s, 60)).toBeGreaterThan(0);
    expect(interestSavedIfClosedAt(s, 60)).toBeLessThan(s.interestLeft!);
    expect(interestSavedIfClosedAt(s, 200)).toBe(0);
  });
});

describe("foreclosure charges", () => {
  const base = {
    outstanding: 1_000_000,
    emi: 12_668,
    ratePct: 9,
    monthsLeft: null,
    asOf: TODAY,
  };

  it("adds GST to the charge", () => {
    expect(
      foreclosureRate({ foreclosurePct: 4, foreclosureGst: true }),
    ).toBeCloseTo(0.0472, 6);
    expect(
      foreclosureRate({ foreclosurePct: 4, foreclosureGst: false }),
    ).toBeCloseTo(0.04, 6);
    expect(
      loanState({ ...base, foreclosurePct: 4, foreclosureGst: true }, TODAY)
        .feeToday,
    ).toBe(47_200);
    expect(loanState(base, TODAY).feeToday).toBe(0);
  });
});

describe("EMI dates", () => {
  it("finds EMI dates, clamping to short months", () => {
    expect(emiDateIn(2027, 2, 31)).toBe("2027-02-28");
    expect(lastEmiOnOrBefore("2026-10-25", 5)).toBe("2026-10-05");
    expect(lastEmiOnOrBefore("2026-10-03", 5)).toBe("2026-09-05");
    expect(nextEmiAfter("2026-10-25", 5)).toBe("2026-11-05");
    expect(nextEmiAfter("2026-10-05", 5)).toBe("2026-11-05");
    expect(nextEmiAfter("2026-12-10", 5)).toBe("2027-01-05");
    expect(emisBetween("2026-10-05", "2026-10-25", 5)).toBe(0);
    expect(emisBetween("2026-10-05", "2026-11-05", 5)).toBe(1);
    expect(emisBetween("2025-12-05", "2026-10-25", 5)).toBe(10);
  });

  it("drops the balance on the EMI date, not before", () => {
    const loan = {
      outstanding: 1_000_000,
      emi: 12_668,
      ratePct: 9,
      monthsLeft: null,
      asOf: "2026-10-05",
      emiDay: 5,
    };
    expect(loanState(loan, "2026-11-04").balance).toBe(1_000_000);
    expect(loanState(loan, "2026-11-05").balance).toBe(
      Math.round(balanceAfter(1_000_000, 9, 12_668, 1)),
    );
    expect(loanState(loan, "2026-10-25").nextEmi).toBe("2026-11-05");
  });

  it("works out today's balance from the original loan", () => {
    // 10 lakh at 9% for 10 years, first EMI on 5 Jan 2026: 10 EMIs paid by 25 Oct 2026.
    const s = loanState(
      {
        outstanding: 1_000_000,
        emi: null,
        ratePct: 9,
        monthsLeft: 120,
        asOf: "2025-12-05",
        emiDay: 5,
        firstEmi: "2026-01-05",
      },
      TODAY,
    );
    expect(s.emi).toBe(12_668);
    expect(s.emisPaid).toBe(10);
    expect(s.balance).toBe(Math.round(balanceAfter(1_000_000, 9, 12_668, 10)));
    expect(s.monthsLeft).toBe(110);
    expect(s.nextEmi).toBe("2026-11-05");
    expect(s.endDate).toBe("2035-12-05");
  });
});

describe("a loan with no EMI", () => {
  it("keeps the balance as typed, with no EMI dates", () => {
    const s = loanState(
      {
        outstanding: 50_000,
        emi: null,
        ratePct: 0,
        monthsLeft: null,
        asOf: "2026-10-01",
        emiDay: 1,
      },
      "2026-12-10",
    );
    expect(s.balance).toBe(50_000);
    expect(s.emi).toBe(0);
    expect(s.emisPaid).toBe(0);
    expect(s.nextEmi).toBeNull();
    expect(s.endDate).toBeNull();
  });
});

describe("prepayment", () => {
  // ₹10 lakh at 9%, ₹20,000 EMI, next EMI 5 Jan 2027.
  const state = loanState(
    {
      outstanding: 1000000,
      emi: 20000,
      ratePct: 9,
      monthsLeft: null,
      asOf: "2026-12-05",
      emiDay: 5,
    },
    "2026-12-10",
  );

  it("keeps the EMI and ends the loan sooner", () => {
    const p = prepayment(state, 200000)!;
    expect(p.clears).toBe(false);
    // 63 EMIs left now; ₹8 lakh at the same EMI takes 48.
    expect(state.monthsLeft).toBe(63);
    expect(p.monthsSooner).toBe(15);
    expect(p.endDate).toBe("2030-12-05");
    // Saved interest is what the 15 dropped EMIs would have cost, less the ₹2 lakh.
    expect(p.interestSaved).toBeGreaterThan(90000);
    expect(p.interestSaved).toBeLessThan(110000);
    expect(p.interestSaved).toBe(
      state.interestLeft! -
        loanState(
          {
            outstanding: 800000,
            emi: 20000,
            ratePct: 9,
            monthsLeft: null,
            asOf: "2026-12-05",
            emiDay: 5,
          },
          "2026-12-10",
        ).interestLeft!,
    );
  });

  it("clears the loan when the amount covers the balance", () => {
    const p = prepayment(state, 2000000)!;
    expect(p).toEqual({
      clears: true,
      interestSaved: state.interestLeft,
      monthsSooner: 63,
      endDate: null,
    });
  });

  it("gives nothing for no amount or a loan with no EMI", () => {
    expect(prepayment(state, 0)).toBeNull();
    const noEmi = loanState(
      {
        outstanding: 50000,
        emi: 0,
        ratePct: 0,
        monthsLeft: null,
        asOf: "2026-12-01",
      },
      "2026-12-10",
    );
    expect(prepayment(noEmi, 1000)).toBeNull();
  });
});
