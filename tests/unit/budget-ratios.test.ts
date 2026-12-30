import { describe, expect, it } from "vitest";
import {
  defaultRatioPlan,
  ratioPlanSchema,
  splitRupees,
} from "@/lib/budget-ratios";
import type { TrackedGoal } from "@/lib/tracker";
const goal = (n: number, type: string, need: number, sip = 0) =>
  ({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    name: `Goal ${n}`,
    type,
    monthlySip: sip,
    extraSipNeeded: need,
    futureTarget: 100000,
    current: 0,
    months: 12,
    targetDate: "2027-11-18",
    status: "behind",
    planRank: n,
  }) as TrackedGoal;

describe("ratio budgets", () => {
  it("conserves integer rupees across main and nested buckets", () => {
    expect(splitRupees(10001, [33.33, 33.33, 33.34])).toEqual([
      3333, 3333, 3335,
    ]);
    expect(splitRupees(15000, [60, 40])).toEqual([9000, 6000]);
    expect(splitRupees(101, [50])).toEqual([51]);
    expect(splitRupees(101, [60, 60])).toEqual([0, 0]);
    for (const n of [1, 7, 99999, 1e9])
      expect(splitRupees(n, [50, 30, 20]).reduce((a, b) => a + b, 0)).toBe(n);
    expect(splitRupees(NaN, [100])).toEqual([0]);
  });
  it("rejects over/under main ratios, excess children, duplicate goals and invalid salary", () => {
    const p = defaultRatioPlan(100000);
    expect(ratioPlanSchema.safeParse(p).success).toBe(true);
    for (const salary of [0, -1, NaN, Infinity, 1.5, 1e10])
      expect(ratioPlanSchema.safeParse({ ...p, salary }).success).toBe(false);
    expect(
      ratioPlanSchema.safeParse({
        ...p,
        buckets: [{ ...p.buckets[0], percent: 99 }],
      }).success,
    ).toBe(false);
    const child = {
      id: "one",
      label: "Safety",
      percent: 60,
      goalId: goal(1, "custom", 1).id,
    };
    const buckets = p.buckets.map((b) => ({ ...b }));
    buckets[0].children = [child, { ...child, id: "two" }];
    expect(ratioPlanSchema.safeParse({ ...p, buckets }).success).toBe(false);
    buckets[0].children = [
      { ...child, percent: 40 },
      { ...child, id: "two", percent: 40, goalId: null },
    ];
    expect(ratioPlanSchema.safeParse({ ...p, buckets }).success).toBe(true);
    buckets[1].children = [{ ...child, id: "three", percent: 10 }];
    expect(ratioPlanSchema.safeParse({ ...p, buckets }).success).toBe(false);
  });
  it("loads older plans without assuming consent or changing saved amounts", () => {
    const old = defaultRatioPlan(100000);
    const { includedEmiIds: _, ...legacy } = old;
    void _;
    const restored = ratioPlanSchema.parse(legacy);
    expect(restored.includedEmiIds).toEqual([]);
    expect(restored.buckets).toEqual(old.buckets);
  });
});
