import { describe, expect, it } from "vitest";
import { syncHealth, syncWarning, whenIST } from "@/lib/card-sync-health";

const key = (over: Partial<Parameters<typeof syncHealth>[0]> = {}) => ({
  created_at: "2026-12-04T18:07:11Z",
  last_used_at: "2026-12-04T18:12:27Z",
  last_added: 0,
  last_unmatched: [],
  ...over,
});

describe("whenIST", () => {
  const now = "2026-12-04T18:30:00Z"; // 5 Dec, 12:00 am IST
  it("says today, yesterday or the date, in IST", () => {
    expect(whenIST("2026-12-04T18:45:00Z", "2026-12-04T19:00:00Z")).toBe(
      "today, 12:15 am",
    );
    expect(whenIST("2026-12-04T18:12:27Z", now)).toBe("yesterday, 11:42 pm");
    expect(whenIST("2026-12-03T04:07:29Z", now)).toBe("3 Dec, 9:37 am");
    expect(whenIST("2026-12-04T06:30:00Z", now)).toBe("yesterday, 12:00 pm");
  });
});

describe("syncHealth", () => {
  it("is fine within 12 hours of the last check", () => {
    const h = syncHealth(
      key({ last_added: 2 }),
      { card: "SBI", at: "2026-12-03T17:05:16Z" },
      "2026-12-05T06:00:00Z",
    );
    expect(h).toMatchObject({
      stale: false,
      added: 2,
      lastCheck: "yesterday, 11:42 pm",
    });
    expect(h.lastSpend).toEqual({ card: "SBI", when: "3 Dec, 10:35 pm" });
    expect(syncWarning(h)).toBeNull();
  });

  it("warns once 12 hours pass with no check", () => {
    const h = syncHealth(key(), null, "2026-12-05T06:12:27Z");
    expect(h.stale).toBe(true);
    expect(syncWarning(h)).toBe(
      "Card spends from email last synced yesterday, 11:42 pm. Check the Gmail script.",
    );
  });

  it("counts from turning on when the script never ran", () => {
    expect(
      syncHealth(key({ last_used_at: null }), null, "2026-12-05T01:00:00Z")
        .stale,
    ).toBe(false);
    const h = syncHealth(
      key({ last_used_at: null }),
      null,
      "2026-12-05T07:00:00Z",
    );
    expect(h.lastCheck).toBeNull();
    expect(syncWarning(h)).toBe(
      "The Gmail script for card spends hasn't run yet.",
    );
  });

  it("warns about card endings that match no card", () => {
    const one = syncHealth(
      key({ last_unmatched: ["1234"] }),
      null,
      "2026-12-04T19:00:00Z",
    );
    expect(syncWarning(one)).toBe(
      "Alert emails for a card ending 1234 don't match any card. Add its last 4 digits in Edit card.",
    );
    const two = syncHealth(
      key({ last_unmatched: ["1234", "9999"] }),
      null,
      "2026-12-04T19:00:00Z",
    );
    expect(syncWarning(two)).toContain("cards ending 1234, 9999");
  });
});
