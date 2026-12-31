import { describe, expect, it } from "vitest";
import { guiltFree, lastSalaryDay, lastStatementDay } from "@/lib/guilt-free";

describe("guilt-free money until salary", () => {
  it("finds the day the last salary landed", () => {
    const credits = [
      { amount: 109239, party: "VFS GLOBAL", date: "2026-12-24" },
      { amount: 189737, party: "Fund redemption", date: "2026-12-26" },
    ];
    expect(lastSalaryDay(credits, "2026-12-31", 160000)).toBe("2026-12-24");
    // No salary seen: the last working day on or before today.
    expect(lastSalaryDay([], "2027-01-10", 160000)).toBe("2026-12-31");
    expect(lastSalaryDay([], "2027-01-29", 160000)).toBe("2027-01-29");
  });

  it("knows each card's last statement day", () => {
    expect(lastStatementDay(30, "2026-12-31")).toBe("2026-12-30");
    expect(lastStatementDay(30, "2027-01-10")).toBe("2026-12-30");
    // February is short: the 30th falls on the 28th.
    expect(lastStatementDay(30, "2027-02-27")).toBe("2027-01-30");
    expect(lastStatementDay(30, "2027-02-28")).toBe("2027-02-28");
    expect(lastStatementDay(null, "2027-01-10")).toBeNull();
  });

  it("keeps the daily amount for every day and counts card spends since salary", () => {
    const g = guiltFree({
      cashflow: 43819,
      cards: [
        {
          statementDay: 30,
          bills: [{ month: "2026-12-01" }],
          alertSpends: [
            { day: "2026-12-20", amount: 5000 }, // before salary
            { day: "2026-12-28", amount: 2000 }, // on the 30 Dec bill
            { day: "2026-12-31", amount: 1200 }, // counts
          ],
        },
        {
          statementDay: null,
          alertSpends: [{ day: "2026-12-26", amount: 500 }],
        },
      ],
      today: "2026-12-31",
      floor: 800,
      salaryOn: "2026-12-24",
      cameEarly: false,
    });
    // 31 Dec to 29 Jan: 29 days, ₹23,200 kept.
    expect(g).toMatchObject({ payday: "2027-01-29", days: 29, kept: 23200 });
    expect(g.cardSince).toBe(1700);
    expect(g.left).toBe(43819 - 1700 - 23200);
  });

  it("counts spends before the statement until its bill is saved", () => {
    const g = guiltFree({
      cashflow: 10000,
      cards: [
        {
          statementDay: 30,
          bills: [{ month: "2026-11-01" }],
          alertSpends: [{ day: "2026-12-28", amount: 2000 }],
        },
      ],
      today: "2026-12-31",
      floor: null,
      salaryOn: "2026-12-24",
    });
    expect(g.cardSince).toBe(2000);
  });

  it("goes below zero when even the basics don't fit", () => {
    const g = guiltFree({
      cashflow: 10000,
      cards: [],
      today: "2026-12-31",
      floor: 800,
      salaryOn: "2026-12-24",
    });
    expect(g.left).toBe(10000 - 23200);
  });
});
