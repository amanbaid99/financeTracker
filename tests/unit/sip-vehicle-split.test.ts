import { expect, it } from "vitest";
import {
  vehicleSplit,
  scaleVehicleAmounts,
  goalVehicleAmounts,
  withGoalVehicleAmounts,
} from "@/lib/sip-vehicle-split";
import {
  scaleSips,
  sipMix,
  sipRowSchema,
  type SipRow,
} from "@/lib/budget-sips";
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002",
  c = "00000000-0000-4000-8000-000000000003",
  g = "00000000-0000-4000-8000-000000000010";
it("6000 with 500 chosen rounds the next fund up to ₹500 and the last takes the rest", () => {
  expect(vehicleSplit(6000, [a, b, c], { [a]: 500 })).toEqual({
    amounts: { [a]: 500, [b]: 3000, [c]: 2500 },
    error: null,
  });
});
it("keeps previous manual choices fixed as another amount changes", () => {
  expect(
    vehicleSplit(6000, [a, b, c], { [a]: 500, [b]: 3000 }).amounts,
  ).toEqual({ [a]: 500, [b]: 3000, [c]: 2500 });
  expect(
    vehicleSplit(6000, [a, b, c], { [a]: 600, [b]: 3000 }).amounts[c],
  ).toBe(2400);
});
it("reduces others when a chosen amount increases and respects an exact zero", () => {
  expect(vehicleSplit(6000, [a, b, c], { [a]: 2100 }).amounts).toEqual({
    [a]: 2100,
    [b]: 2000,
    [c]: 1900,
  });
  expect(vehicleSplit(6000, [a, b, c], { [a]: 0 }).amounts).toEqual({
    [a]: 0,
    [b]: 3000,
    [c]: 3000,
  });
});
it("rounds top to bottom in the order shown, so the last fund takes the odd rupees", () => {
  const one = vehicleSplit(6001, [a, b, c], { [a]: 500 });
  expect(one.amounts).toEqual({ [a]: 500, [b]: 3000, [c]: 2501 });
  expect(vehicleSplit(6001, [a, c, b], { [a]: 500 }).amounts).toEqual({
    [a]: 500,
    [c]: 3000,
    [b]: 2501,
  });
  expect(vehicleSplit(5000, [a, b, c]).amounts).toEqual({
    [a]: 2000,
    [b]: 2000,
    [c]: 1000,
  });
  expect(vehicleSplit(700, [a, b]).amounts).toEqual({ [a]: 500, [b]: 200 });
  expect(Object.values(one.amounts).reduce((s, n) => s + n, 0)).toBe(6001);
});
it("does not make negative automatic amounts and rejects overfilled or incomplete manual splits", () => {
  const over = vehicleSplit(6000, [a, b, c], { [a]: 7000 });
  expect(over.error).toContain("exceed");
  expect(over.amounts[b]).toBe(0);
  expect(
    vehicleSplit(6000, [a, b, c], { [a]: 500, [b]: 500, [c]: 500 }).error,
  ).toContain("add up");
  expect(vehicleSplit(6000, [a], { [a]: 6000 }).error).toBeNull();
});
it("flags unavailable vehicle choices and invalid values without changing them", () => {
  expect(vehicleSplit(6000, [b, c], { [a]: 500 }).error).toContain("changed");
  expect(vehicleSplit(6000, [a], { [a]: -1 }).error).toContain("whole-rupee");
  expect(vehicleSplit(0, [a, b]).amounts).toEqual({ [a]: 0, [b]: 0 });
});
it("scales saved fund choices with a changed goal total, including large amounts", () => {
  expect(scaleVehicleAmounts({ [a]: 500 }, 6000, 9000)).toEqual({ [a]: 1000 });
  const result = scaleVehicleAmounts(
    { [a]: 333333333, [b]: 333333333 },
    999999999,
    1000000000,
  );
  expect(Object.values(result).every(Number.isSafeInteger)).toBe(true);
  expect(Object.values(result).reduce((s, n) => s + n, 0)).toBeLessThanOrEqual(
    1000000000,
  );
});
it("saving a goal split preserves the goal total and every other goal", () => {
  const rows: SipRow[] = [
    {
      id: "g",
      goalId: g,
      investmentId: null,
      label: "Retirement",
      amount: 6000,
    },
    {
      id: "other",
      goalId: b,
      investmentId: null,
      label: "Travel",
      amount: 10000,
    },
  ];
  const snapshot = JSON.stringify(rows);
  const result = withGoalVehicleAmounts(rows, g, "Retirement", { [a]: 500 });
  expect(result[0].amount).toBe(6000);
  expect(result[1]).toEqual(rows[1]);
  expect(goalVehicleAmounts(result, g, 9000)).toEqual({ [a]: 1000 });
  expect(JSON.stringify(rows)).toBe(snapshot);
  expect(sipRowSchema.safeParse(result[0]).success).toBe(true);
});
it("budget scaling retains custom vehicle preferences and exact totals", () => {
  const result = scaleSips(
    [
      {
        id: "g",
        goalId: g,
        investmentId: null,
        label: "Retirement",
        amount: 6000,
        vehicleAmounts: { [a]: 500 },
      },
    ],
    9000,
  );
  expect(result[0].amount).toBe(9000);
  expect(result[0].vehicleAmounts).toEqual({ [a]: 1000 });
});
it("asset mix reflects actual custom amounts instead of equal shares", () => {
  const mix = sipMix([
    {
      amount: 6000,
      classes: ["retirement", "equity", "equity"],
      allocations: [500, 2750, 2750],
    },
  ]);
  expect(mix.find((x) => x.key === "retirement")!.value).toBe(500);
  expect(mix.find((x) => x.key === "equity")!.value).toBe(5500);
});
it("schema rejects invalid IDs and choices above the goal total", () => {
  const row = {
    id: "g",
    goalId: g,
    investmentId: null,
    label: "Retirement",
    amount: 6000,
  };
  expect(
    sipRowSchema.safeParse({ ...row, vehicleAmounts: { foreign: 500 } })
      .success,
  ).toBe(false);
  expect(
    sipRowSchema.safeParse({ ...row, vehicleAmounts: { [a]: 7000 } }).success,
  ).toBe(false);
});
