import { describe, expect, it } from "vitest";
import { personalPace } from "@/lib/personal-pace";

// Salary came early on 24 Dec; the next payday is Friday 29 Jan.
const base = { personal: 25000, lastSalary: "2026-12-24" };

describe("personalPace", () => {
  it("is on track when Personal lasts at this pace", () => {
    // 10 days in (24 Dec to 2 Jan), ₹5,000 spent: ₹500 a day.
    expect(personalPace({ ...base, spent: 5000, today: "2027-01-02" })).toEqual(
      {
        state: "fine",
        label: "On track",
        text: "At ₹500 a day you'll have ₹6,500 of Personal left at salary. Up to ₹740 a day is fine.",
        daysLeft: 27,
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
      text: "At ₹1,500 a day, Personal runs out on 8 Jan. Keep to ₹370 a day till salary.",
      daysLeft: 27,
    });
  });

  it("uses your usual spending in the first week after salary", () => {
    // 3 days in with a big Christmas spend: not a pace yet.
    expect(
      personalPace({
        ...base,
        spent: 8000,
        today: "2026-12-26",
        usual: 12000,
      })?.text,
    ).toBe(
      "At your usual ₹400 a day you'll have ₹3,400 of Personal left at salary. Up to ₹500 a day is fine.",
    );
    // With no history: just the safe amount.
    expect(
      personalPace({ ...base, spent: 3000, today: "2026-12-25" })?.text,
    ).toBe("₹628 a day keeps you inside Personal for the 35 days to salary.");
  });

  it("says slow down when less than ₹500 a day is left", () => {
    // 26 Dec, salary on 24 Dec: ₹12,000 already spent. At the usual ₹300 a
    // day it would last, but ₹13,000 over 34 days is only ₹382 a day.
    expect(
      personalPace({ ...base, spent: 12000, today: "2026-12-26", usual: 9000 }),
    ).toEqual({
      state: "slow",
      label: "Slow down",
      text: "Only ₹382 a day of Personal left for the 34 days to salary. Keep to that.",
      daysLeft: 34,
    });
  });

  it("says over once Personal is used up", () => {
    const pace = personalPace({ ...base, spent: 27500, today: "2027-01-10" });
    expect(pace?.state).toBe("over");
    expect(pace?.text).toBe(
      "Personal is used up, ₹2,500 over. The rest comes out of savings. 19 days to salary.",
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
