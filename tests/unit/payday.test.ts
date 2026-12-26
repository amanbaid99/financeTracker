import { describe, expect, it } from "vitest";
import {
  isWorkingDay,
  nextPayday,
  payWindow,
  paydayAfter,
  paydayIn,
} from "@/lib/payday";

describe("payday", () => {
  it("is the last working day of the month", () => {
    expect(paydayIn("2026-12-10")).toBe("2026-12-31"); // Thursday
    expect(paydayIn("2027-01-05")).toBe("2027-01-29"); // 31st a Sunday
    expect(paydayIn("2027-07-01")).toBe("2027-07-30"); // 31st a Saturday
  });
  it("moves back past bank holidays", () => {
    // 31 Mar 2026 is Mahavir Jayanti, a Maharashtra bank holiday.
    expect(isWorkingDay("2026-03-31")).toBe(false);
    expect(paydayIn("2026-03-01")).toBe("2026-03-30");
    // Diwali 2027: 29 Oct is a holiday and 30-31 a weekend.
    expect(paydayIn("2027-10-01")).toBe("2027-10-28");
  });
  it("is next month's once this month's salary is in", () => {
    // Salary came early on 24 Dec (Christmas).
    expect(nextPayday("2026-12-24", "2026-12-26")).toBe("2027-01-29");
    expect(nextPayday(null, "2026-12-26")).toBe("2026-12-31");
  });
  it("waits a few days for a late salary, then moves on", () => {
    expect(nextPayday("2026-11-30", "2027-01-30")).toBe("2027-01-30");
    // Over the month line: January's salary still not in on 1 Feb.
    expect(nextPayday("2026-11-30", "2027-02-01")).toBe("2027-02-01");
    expect(nextPayday("2026-11-30", "2027-02-03")).toBe("2027-02-26");
  });
  it("counts the month from the salary that came, else the last payday", () => {
    expect(payWindow("2026-12-24", "2026-12-26")).toEqual({
      from: "2026-12-24",
      next: "2027-01-29",
    });
    expect(payWindow(null, "2027-01-05")).toEqual({
      from: "2026-12-31",
      next: "2027-01-29",
    });
  });
  it("gives the payday some months on", () => {
    expect(paydayAfter("2027-01-29", 2)).toBe("2027-03-31");
  });
});
