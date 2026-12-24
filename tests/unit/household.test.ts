import { describe, expect, it } from "vitest";
import {
  UNSORTED,
  balanceAfter,
  balanceText,
  countsByDefault,
  householdMonths,
  householdSummary,
  householdTypes,
  momBalance,
  monthDetail,
  type EntryKind,
  type HouseholdEntry,
} from "@/lib/household";
import { parseDrafts } from "@/lib/household-ai";

let n = 0;
const entry = (
  kind: EntryKind,
  date: string,
  amount: number,
  category: string | null = kind === "spent" || kind === "mom_paid"
    ? "House"
    : null,
  counts = true,
  note: string | null = null,
): HouseholdEntry => ({
  id: `e${n++}`,
  kind,
  date,
  amount,
  category,
  counts,
  note,
});
const spend = (
  date: string,
  amount: number,
  category: string | null = "House",
) => entry("spent", date, amount, category);

describe("momBalance", () => {
  it("starts with what's owed to Mom and moves with each log", () => {
    const es = [
      entry("opening", "2026-10-01", 53765),
      spend("2026-12-01", 3200), // comes off what you owe
      entry("spent", "2026-12-02", 999, "House", false), // only tracked
      entry("mom_paid", "2026-12-03", 1500), // you owe her more
      entry("to_mom", "2026-12-04", 10000), // you gave her money
    ];
    expect(momBalance(es)).toBe(-53765 + 3200 - 1500 + 10000);
    expect(balanceText(momBalance(es))).toBe("You owe Mom ₹42,065");
  });

  it("turns into Mom owing you, and settling brings it back to square", () => {
    const es = [
      entry("opening", "2026-10-01", 1000),
      spend("2026-12-01", 5200),
    ];
    expect(balanceText(momBalance(es))).toBe("Mom owes you ₹4,200");
    es.push(entry("deducted", "2026-12-31", 4200));
    expect(balanceText(momBalance(es))).toBe("All square");
  });

  it("previews a log before saving", () => {
    expect(
      balanceAfter(-500, { kind: "spent", amount: 700, counts: true }),
    ).toBe(200);
    expect(
      balanceAfter(-500, { kind: "spent", amount: 700, counts: false }),
    ).toBe(-500);
    expect(
      balanceAfter(300, { kind: "deducted", amount: 300, counts: true }),
    ).toBe(0);
  });

  it("counts with Mom by default only while you owe her", () => {
    expect(countsByDefault(-1)).toBe(true);
    expect(countsByDefault(0)).toBe(false);
    expect(countsByDefault(250)).toBe(false);
  });
});

describe("householdTypes", () => {
  it("offers the ready-made types, then your own by how often you use them", () => {
    expect(
      householdTypes([
        spend("2026-12-01", 1, "Groceries"),
        spend("2026-12-02", 1, "Maid"),
        spend("2026-12-03", 1, "Groceries"),
        spend("2026-12-04", 1, "house"),
        spend("2026-12-05", 1, null),
      ]),
    ).toEqual(["House", "Mom's", "Appliance", "Groceries", "Maid"]);
  });
});

describe("householdSummary", () => {
  it("is empty with nothing logged", () => {
    const s = householdSummary(
      [entry("opening", "2026-12-01", 100)],
      "2026-12-24",
    );
    expect(s).toMatchObject({
      thisMonth: 0,
      average: null,
      total: 0,
      count: 0,
    });
    expect(s.months.map((m) => m.label)).toEqual([
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ]);
    expect(s.note).toBe("Nothing logged yet. Log your first home expense.");
  });

  it("counts spends whoever paid, not money between you and Mom", () => {
    const es = [
      spend("2026-12-03", 3000, "House"),
      spend("2026-12-10", 9000, "Appliance"),
      entry("mom_paid", "2026-12-12", 500, "Mom's"),
      spend("2026-12-20", 1000, null),
      entry("to_mom", "2026-12-21", 7000),
      entry("deducted", "2026-12-22", 300),
      spend("2026-11-05", 4000, "Mom's"),
      spend("2026-10-05", 7000, "House"),
      spend("2025-01-01", 500, "House"), // before the 6 months
    ];
    const s = householdSummary(es, "2026-12-24");
    expect(s.thisMonth).toBe(13500);
    expect(s.lastMonth).toBe(4000);
    // Jul to Nov all count: the first spend is long before them.
    expect(s.average).toBe(2200);
    expect(s.total).toBe(25000);
    expect(s.typesThisMonth.map((t) => [t.type, t.amount])).toEqual([
      ["Appliance", 9000],
      ["House", 3000],
      [UNSORTED, 1000],
      ["Mom's", 500],
    ]);
    expect(s.note).toBe(
      "₹13,500 so far this month, ₹11,300 more than your usual month. Most went on Appliance.",
    );
  });

  it("only averages months since the first spend", () => {
    const s = householdSummary(
      [spend("2026-11-10", 4000), spend("2026-12-01", 4100)],
      "2026-12-24",
    );
    expect(s.average).toBe(4000);
    expect(s.note).toBe(
      "₹4,100 so far this month, about your usual month. Most went on House.",
    );
  });
});

describe("monthDetail and householdMonths", () => {
  it("shows one month's spends by type and every log in it", () => {
    const es = [
      entry("opening", "2026-10-01", 9999),
      entry("mom_paid", "2026-10-02", 100, "Mom's"),
      spend("2026-10-09", 300, "House"),
      entry("to_mom", "2026-10-10", 50),
      spend("2026-08-01", 50),
    ];
    const d = monthDetail(es, "2026-10");
    expect(d).toMatchObject({
      label: "October 2026",
      total: 400,
      momPaid: 100,
    });
    expect(d.types.map((t) => t.type)).toEqual(["House", "Mom's"]);
    expect(d.entries.map((e) => e.kind)).toEqual([
      "to_mom",
      "spent",
      "mom_paid",
    ]);
    expect(householdMonths(es, "2026-12-24")).toEqual([
      "2026-12",
      "2026-10",
      "2026-08",
    ]);
  });
});

describe("parseDrafts", () => {
  const text = "ordered a mixer 3200, Mom bought groceries 1500, gave Mom 2k";
  it("keeps good items and flags amounts not in the text", () => {
    const reply = JSON.stringify({
      items: [
        { kind: "spent", amount: 3200, type: "Appliance", note: "Mixer" },
        {
          kind: "mom_paid",
          amount: 1500,
          type: "Groceries",
          note: "groceries",
        },
        { kind: "to_mom", amount: 2000, type: "House", note: "" },
        { kind: "spent", amount: 4700, type: "House", note: "total" },
      ],
    });
    expect(parseDrafts(reply, text)).toEqual([
      {
        kind: "spent",
        amount: 3200,
        type: "Appliance",
        note: "Mixer",
        check: false,
      },
      {
        kind: "mom_paid",
        amount: 1500,
        type: "Groceries",
        note: "groceries",
        check: false,
      },
      { kind: "to_mom", amount: 2000, type: null, note: null, check: false },
      {
        kind: "spent",
        amount: 4700,
        type: "House",
        note: "total",
        check: true,
      },
    ]);
  });

  it("drops anything odd and survives a bad reply", () => {
    const reply = `Sure! {"items": [{"kind": "opening", "amount": 5}, {"kind": "spent", "amount": -1}, {"kind": "spent", "amount": 2.5}, {"kind": "deducted", "amount": 300}]}`;
    expect(parseDrafts(reply, "took 300 off")).toEqual([
      { kind: "deducted", amount: 300, type: null, note: null, check: false },
    ]);
    expect(parseDrafts("no json here", text)).toEqual([]);
  });
});
