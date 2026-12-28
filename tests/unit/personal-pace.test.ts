import { describe, expect, it } from "vitest";
import { overallPace, spareForLoan } from "@/lib/personal-pace";

// Salary came early on 24 Dec; the next payday is Friday 29 Jan.
const base = { lastSalary: "2026-12-24", today: "2026-12-28" };

describe("overallPace", () => {
  it("is Overall divided by the days till salary", () => {
    expect(overallPace({ ...base, overall: 51808 })).toEqual({
      state: "fine",
      label: "On track",
      text: "₹1,619 a day • 32 days until salary",
      hint: null,
      daysLeft: 32,
    });
  });

  it("says slow down under ₹500 a day", () => {
    const p = overallPace({ ...base, overall: 15999 });
    expect(p.state).toBe("slow");
    expect(p.text).toBe("₹499 a day • 32 days until salary");
    expect(p.hint).toBe("Under ₹500 a day till salary. Go easy.");
    expect(overallPace({ ...base, overall: 16000 }).state).toBe("fine");
  });

  it("is ₹0 a day when Overall is below zero", () => {
    const p = overallPace({ ...base, overall: -2000 });
    expect(p.state).toBe("slow");
    expect(p.text).toBe("₹0 a day • 32 days until salary");
  });
});

describe("spareForLoan", () => {
  it("is what's above ₹1,000 a day till salary, in ₹500s", () => {
    // ₹51,808 over 32 days: keep ₹32,000, ₹19,808 spare, so ₹19,500.
    expect(
      spareForLoan({ overall: 51808, daysLeft: 32, outstanding: 200000 }),
    ).toBe(19500);
  });

  it("never asks for more than what's left on the loan", () => {
    expect(
      spareForLoan({ overall: 100000, daysLeft: 10, outstanding: 4000 }),
    ).toBe(4000);
  });

  it("is nothing under ₹500 spare", () => {
    expect(
      spareForLoan({ overall: 32400, daysLeft: 32, outstanding: 200000 }),
    ).toBeNull();
    expect(
      spareForLoan({ overall: -5000, daysLeft: 32, outstanding: 200000 }),
    ).toBeNull();
  });
});
