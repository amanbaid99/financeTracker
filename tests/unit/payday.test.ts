import { describe, expect, it } from "vitest";
import { lastWorkingDay, nextPayday, salaryCameEarly } from "@/lib/payday";

describe("payday", () => {
  it("is the last Monday to Friday of the month", () => {
    expect(lastWorkingDay(2027, 1)).toBe("2027-01-29"); // 31st is a Sunday
    expect(lastWorkingDay(2026, 12)).toBe("2026-12-31"); // a Thursday
    expect(lastWorkingDay(2027, 7)).toBe("2027-07-30"); // 31st is a Saturday
  });

  it("moves to next month on salary day or after an early salary", () => {
    expect(nextPayday("2026-12-15")).toBe("2026-12-31");
    expect(nextPayday("2026-12-31")).toBe("2027-01-29");
    expect(nextPayday("2026-12-30", true)).toBe("2027-01-29");
  });

  it("spots a salary that came early, not fund redemptions or card money", () => {
    const credits = [
      {
        amount: 65000,
        party: "DSP MUTUAL FUND REDEMPTION AC",
        date: "2026-12-23",
      },
      {
        amount: 100000,
        party: "ICICI BANK CREDIT CARD WITHDRAWAL",
        date: "2026-12-28",
      },
    ];
    expect(salaryCameEarly(credits, "2026-12-30", 160000)).toBe(false);
    const paid = [
      ...credits,
      { amount: 109239, party: "AN EMPLOYER PVT LTD", date: "2026-12-24" },
    ];
    expect(salaryCameEarly(paid, "2026-12-30", 160000)).toBe(true);
    // Too long before salary day to be salary.
    expect(
      salaryCameEarly(
        [{ amount: 109239, party: "AN EMPLOYER PVT LTD", date: "2026-12-10" }],
        "2026-12-30",
        160000,
      ),
    ).toBe(false);
    // Without a salary on Budget it never guesses.
    expect(salaryCameEarly(paid, "2026-12-30", 0)).toBe(false);
  });
});
