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

  it("is orange under ₹800 a day and red under ₹600", () => {
    // 32 days: ₹800 a day is ₹25,600; ₹600 a day is ₹19,200.
    expect(overallPace({ ...base, overall: 25600 }).state).toBe("fine");
    const tight = overallPace({ ...base, overall: 25599 });
    expect(tight.state).toBe("tight");
    expect(tight.label).toBe("Getting tight");
    expect(tight.text).toBe("₹799 a day • 32 days until salary");
    expect(tight.hint).toBe("Under ₹800 a day till salary. Go easy.");
    expect(overallPace({ ...base, overall: 19200 }).state).toBe("tight");
    const slow = overallPace({ ...base, overall: 19199 });
    expect(slow.state).toBe("slow");
    expect(slow.label).toBe("Slow down");
    expect(slow.hint).toBe(
      "Under ₹600 a day till salary. Spend only on what you need.",
    );
  });

  it("is ₹0 a day when Overall is below zero", () => {
    const p = overallPace({ ...base, overall: -2000 });
    expect(p.state).toBe("slow");
    expect(p.text).toBe("₹0 a day • 32 days until salary");
  });
});

describe("spareForLoan", () => {
  it("is what's above ₹1,200 a day till salary, in ₹1,000s", () => {
    // ₹51,808 over 32 days: keep ₹38,400, ₹13,408 spare, so ₹13,000.
    expect(
      spareForLoan({ overall: 51808, daysLeft: 32, outstanding: 200000 }),
    ).toBe(13000);
  });

  it("rounds down to ₹1,000s", () => {
    expect(
      spareForLoan({ overall: 40900, daysLeft: 32, outstanding: 200000 }),
    ).toBe(2000);
  });

  it("never asks for more than what's left on the loan", () => {
    expect(
      spareForLoan({ overall: 100000, daysLeft: 10, outstanding: 4000 }),
    ).toBe(4000);
  });

  it("is nothing under ₹1,000 spare", () => {
    expect(
      spareForLoan({ overall: 39300, daysLeft: 32, outstanding: 200000 }),
    ).toBeNull();
    expect(
      spareForLoan({ overall: -5000, daysLeft: 32, outstanding: 200000 }),
    ).toBeNull();
  });
});
