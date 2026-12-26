import { describe, expect, it } from "vitest";
import { personalPace } from "@/lib/personal-pace";

// Salary came on 24 Dec; the next is expected on 24 Jan.
const base = { personal: 25000, lastSalary: "2026-12-24" };

describe("personalPace", () => {
  it("is on track when Personal lasts at this pace", () => {
    // 10 days in (24 Dec to 2 Jan), ₹5,000 spent: ₹500 a day.
    expect(personalPace({ ...base, spent: 5000, today: "2027-01-02" })).toEqual(
      {
        state: "fine",
        label: "On track",
        text: "At ₹500 a day you'll have ₹9,000 of Personal left at salary. Up to ₹909 a day is fine.",
        daysLeft: 22,
      },
    );
  });

  it("says slow down only when Personal won't last", () => {
    // 10 days in, ₹15,000 spent: ₹1,500 a day runs out before salary.
    expect(
      personalPace({ ...base, spent: 15000, today: "2027-01-02" }),
    ).toEqual({
      state: "slow",
      label: "Slow down",
      text: "At ₹1,500 a day, Personal runs out on 8 Jan. Keep to ₹454 a day till salary.",
      daysLeft: 22,
    });
  });

  it("uses your usual spending in the first week after salary", () => {
    // 3 days in with a big Christmas spend: not a pace yet.
    expect(
      personalPace({
        ...base,
        spent: 8000,
        today: "2026-12-26",
        usual: 15000,
      })?.text,
    ).toBe(
      "At your usual ₹500 a day you'll have ₹2,500 of Personal left at salary. Up to ₹586 a day is fine.",
    );
    // With no history: just the safe amount.
    expect(
      personalPace({ ...base, spent: 3000, today: "2026-12-25" })?.text,
    ).toBe("₹733 a day keeps you inside Personal for the 30 days to salary.");
  });

  it("says over once Personal is used up", () => {
    const pace = personalPace({ ...base, spent: 27500, today: "2027-01-10" });
    expect(pace?.state).toBe("over");
    expect(pace?.text).toBe(
      "Personal is used up, ₹2,500 over. The rest comes out of savings. 14 days to salary.",
    );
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
