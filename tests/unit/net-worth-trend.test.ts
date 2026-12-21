import { describe, expect, it } from "vitest";
import { netWorthTrend } from "@/lib/net-worth-trend";

describe("netWorthTrend", () => {
  it("keeps one point a day, oldest first, and ends on the live numbers", () => {
    const rows = [
      { day: "2026-12-10", assets: 200, liabilities: 500 },
      { day: "2026-11-06", assets: 100, liabilities: 600 },
      { day: "2026-11-06", assets: 150, liabilities: 650 },
      { day: "2026-12-21", assets: 999, liabilities: 1 },
    ];
    expect(
      netWorthTrend(rows, "2026-12-21", { own: 229167.4, owe: 563111 }),
    ).toEqual([
      { day: "2026-11-06", own: 150, owe: 650 },
      { day: "2026-12-10", own: 200, owe: 500 },
      { day: "2026-12-21", own: 229167, owe: 563111 },
    ]);
  });

  it("is just today with no history", () => {
    expect(netWorthTrend([], "2026-12-21", { own: 5, owe: 0 })).toEqual([
      { day: "2026-12-21", own: 5, owe: 0 },
    ]);
  });
});
