import { describe, expect, it } from "vitest";
import { personalPace } from "@/lib/personal-pace";

// Salary came early on 24 Dec; the next payday is Friday 29 Jan.
const base = { personal: 25000, lastSalary: "2026-12-24" };

const on = (text: string, daysLeft: number) => ({
  state: "fine",
  label: "On track",
  text,
  hint: null,
  daysLeft,
});
const slow = (text: string, daysLeft: number) => ({
  state: "slow",
  label: "Slow down",
  text,
  hint: "Reduce spending to make the money last till salary.",
  daysLeft,
});

describe("personalPace", () => {
  it("is on track when Personal lasts at this pace", () => {
    // 10 days in (24 Dec to 2 Jan), ₹5,000 spent: ₹500 a day.
    expect(personalPace({ ...base, spent: 5000, today: "2027-01-02" })).toEqual(
      on("₹740 a day • 27 days until salary", 27),
    );
  });

  it("says slow down only when Personal won't last", () => {
    // 10 days in, ₹15,000 spent: ₹1,500 a day runs out before salary.
    expect(
      personalPace({ ...base, spent: 15000, today: "2027-01-02" }),
    ).toEqual(slow("₹370 a day • 27 days until salary", 27));
  });

  it("uses your usual spending in the first week after salary", () => {
    // 3 days in with a big Christmas spend: not a pace yet.
    expect(
      personalPace({ ...base, spent: 8000, today: "2026-12-26", usual: 12000 }),
    ).toEqual(on("₹500 a day • 34 days until salary", 34));
    // Usual spending that wouldn't last: slow down.
    expect(
      personalPace({ ...base, spent: 3000, today: "2026-12-26", usual: 30000 })
        ?.state,
    ).toBe("slow");
    // With no history: just the safe amount.
    expect(personalPace({ ...base, spent: 3000, today: "2026-12-25" })).toEqual(
      on("₹628 a day • 35 days until salary", 35),
    );
  });

  it("says slow down when less than ₹500 a day is left", () => {
    // ₹13,000 over 34 days is only ₹382 a day, though the usual would last.
    expect(
      personalPace({ ...base, spent: 12000, today: "2026-12-26", usual: 9000 }),
    ).toEqual(slow("₹382 a day • 34 days until salary", 34));
  });

  it("says over once Personal is used up", () => {
    const pace = personalPace({ ...base, spent: 27500, today: "2027-01-10" });
    expect(pace).toMatchObject({
      state: "over",
      text: "₹0 a day • 19 days until salary",
      hint: "Personal is used up, ₹2,500 over. Cut back to make the money last till salary.",
    });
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
