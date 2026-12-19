import { describe, expect, it } from "vitest";
import { spareCash } from "@/lib/spare-cash";
import type { Investment } from "@/lib/tracker";

const inv = (over: Partial<Investment> & { id: string }): Investment => ({
  kind: "savings",
  name: null,
  category: null,
  value: 0,
  monthlySip: 0,
  returnPct: null,
  ...over,
});

describe("spareCash", () => {
  const all = [
    inv({ id: "sav", value: 50000 }),
    inv({ id: "fd", kind: "fd", value: 100000 }),
    inv({
      id: "liq",
      kind: "mutual_fund",
      category: "liquid_fund",
      value: 30000,
    }),
    inv({
      id: "idx",
      kind: "mutual_fund",
      category: "equity_index",
      value: 200000,
    }),
    inv({ id: "locked", kind: "fd", value: 70000, availability: "locked" }),
  ];

  it("adds easy-to-reach money on no goal", () => {
    expect(spareCash(all, [])).toBe(180000);
  });

  it("leaves out money on a goal, even partly", () => {
    expect(
      spareCash(all, [
        { goalId: "em", investmentId: "fd", percent: 100 },
        { goalId: "trip", investmentId: "liq", percent: 40 },
      ]),
    ).toBe(50000);
  });
});
