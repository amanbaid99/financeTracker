import { describe, expect, it } from "vitest";
import { personalPace } from "@/lib/personal-pace";

// Salary came on 24 Dec; the next is expected on 24 Jan.
const base = { personal: 25000, lastSalary: "2026-12-24" };

describe("personalPace", () => {
  it("is on track when Personal lasts at this pace", () => {
    // 4 days in (24 to 27 Dec), ₹2,000 spent: ₹500 a day.
    expect(personalPace({ ...base, spent: 2000, today: "2026-12-27" })).toEqual(
      {
        state: "fine",
        label: "On track",
        text: "At ₹500 a day you'll have ₹9,000 of Personal left at salary. Up to ₹821 a day is fine.",
        daysLeft: 28,
      },
    );
  });

  it("says slow down only when Personal won't last", () => {
    // 4 days in, ₹6,000 spent: ₹1,500 a day runs out before salary.
    expect(personalPace({ ...base, spent: 6000, today: "2026-12-27" })).toEqual(
      {
        state: "slow",
        label: "Slow down",
        text: "At ₹1,500 a day, Personal runs out on 8 Jan. Keep to ₹678 a day till salary.",
        daysLeft: 28,
      },
    );
  });

  it("says over once Personal is used up", () => {
    const pace = personalPace({ ...base, spent: 27500, today: "2027-01-10" });
    expect(pace?.state).toBe("over");
    expect(pace?.text).toBe(
      "Personal is used up, ₹2,500 over. The rest comes out of savings. 14 days to salary.",
    );
  });

  it("waits a few days after the salary before judging a pace", () => {
    expect(
      personalPace({ ...base, spent: 3000, today: "2026-12-25" })?.text,
    ).toBe("₹733 a day keeps you inside Personal for the 30 days to salary.");
  });

  it("says nothing without a Personal budget", () => {
    expect(
      personalPace({
        personal: 0,
        spent: 0,
        lastSalary: null,
        today: "2026-12-27",
      }),
    ).toBeNull();
  });
});
