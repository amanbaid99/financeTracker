import { describe, expect, it } from "vitest";
import { loungesLeft, periodOf, readAllowances } from "@/lib/card-lounges";
import type { Card } from "@/lib/cards";

const base = {
  id: "c",
  label: "Card",
  annualFee: null,
  yearStart: null,
  rewards: null,
  benefits: [],
  milestones: [],
  bills: [],
} as unknown as Card;

describe("periodOf", () => {
  it("covers calendar months and quarters", () => {
    expect(periodOf("month", "2026-02-10")).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
      label: "Feb 2026",
    });
    expect(periodOf("quarter", "2026-12-06")).toMatchObject({
      start: "2026-10-01",
      end: "2026-12-31",
    });
  });
  it("uses the card year when its start is set", () => {
    expect(periodOf("year", "2026-12-06", "2027-02-01")).toEqual({
      start: "2026-02-01",
      end: "2027-01-31",
      label: "till 31 Jan 2027",
    });
    expect(periodOf("year", "2026-12-06")).toMatchObject({
      start: "2026-01-01",
      end: "2026-12-31",
    });
  });
});

describe("readAllowances", () => {
  it("keeps valid entries only", () => {
    expect(readAllowances(null)).toBeNull();
    expect(readAllowances({})).toEqual({});
    expect(
      readAllowances({
        domestic: { count: 4, per: "quarter" },
        international: { count: 0, per: "year" },
      }),
    ).toEqual({ domestic: { count: 4, per: "quarter" } });
  });
});

describe("loungesLeft", () => {
  const today = "2026-12-06";
  it("counts visits per type in each period", () => {
    const card = {
      ...base,
      loungeAllowances: {
        domestic: { count: 2, per: "quarter" as const },
        international: { count: 2, per: "year" as const },
      },
      loungeVisits: [
        { id: "1", ruleId: "domestic", date: "2026-11-02", visits: 1 },
        { id: "2", ruleId: "quarter", date: "2026-10-05", visits: 1 },
        { id: "3", ruleId: "domestic", date: "2026-09-30", visits: 1 },
        { id: "4", ruleId: "international", date: "2026-03-01", visits: 1 },
        { id: "5", ruleId: "brochure-rule", date: "2026-11-01", visits: 1 },
      ],
    };
    const r = loungesLeft(card, today);
    expect(r.status).toBe("set");
    expect(r.rows.map((x) => [x.kind, x.left])).toEqual([
      ["domestic", 0],
      ["international", 1],
    ]);
    expect(r.history.map((v) => v.id)).toEqual(["1", "2", "3", "4"]);
  });
  it("tells not added from no access", () => {
    expect(loungesLeft({ ...base, loungeAllowances: null }, today).status).toBe(
      "unset",
    );
    expect(loungesLeft({ ...base, loungeAllowances: {} }, today).status).toBe(
      "none",
    );
  });
});
