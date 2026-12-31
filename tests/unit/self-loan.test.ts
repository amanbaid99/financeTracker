import { describe, expect, it } from "vitest";
import { selfLoanLeft, selfLoanPerMonth } from "@/lib/self-loan";

const e = (kind: "took" | "paid", amount: number) => ({
  id: `${kind}${amount}`,
  kind,
  amount,
  date: "2026-12-10",
  note: null,
});

describe("self loan", () => {
  it("is what was taken out less what was paid back", () => {
    expect(
      selfLoanLeft([
        e("took", 67000),
        e("took", 34000),
        e("took", 5000),
        e("paid", 14674),
      ]),
    ).toBe(91326);
  });

  it("splits what's left over the months to the clear-by date", () => {
    // Jan, Feb, Mar and Apr salaries.
    expect(selfLoanPerMonth(91326, "2027-04-30", "2026-12-31")).toBe(22832);
    expect(selfLoanPerMonth(10000, "2026-12-31", "2026-12-31")).toBe(10000);
    expect(selfLoanPerMonth(0, "2027-04-30", "2026-12-31")).toBeNull();
    expect(selfLoanPerMonth(5000, null, "2026-12-31")).toBeNull();
  });
});
