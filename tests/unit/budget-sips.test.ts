import { describe, expect, it } from "vitest";
import { budgetSheetSchema } from "@/lib/budget-sheet";
import { includedSipRows, sipsByGoal, type SipRow } from "@/lib/budget-sips";

const G1 = "00000000-0000-4000-8000-000000000001";
const G2 = "00000000-0000-4000-8000-000000000002";
const row = (
  id: string,
  amount: number,
  goalId: string | null = G1,
  locked = false,
): SipRow => ({
  id,
  investmentId: null,
  label: id,
  amount,
  goalId,
  ...(locked ? { locked } : {}),
});

describe("sipStatus and sipsByGoal", () => {
  it("totals amounts per goal", () => {
    expect(
      sipsByGoal([
        row("a", 1000),
        row("b", 2000),
        row("c", 500, G2),
        row("d", 300, null),
      ]),
    ).toEqual(
      new Map([
        [G1, 3000],
        [G2, 500],
      ]),
    );
  });
});

it("saves SIP rows inside the budget", () => {
  const plan = {
    version: 2 as const,
    salary: 100000,
    rows: [],
    excludedLoanIds: [],
    sips: [row("a", 5000)],
  };
  expect(budgetSheetSchema.parse(plan).sips).toHaveLength(1);
  expect(
    budgetSheetSchema.safeParse({
      ...plan,
      sips: [{ ...row("a", 5000), label: "" }],
    }).success,
  ).toBe(false);
});

it("keeps parked SIP rows saved but excludes them from goal contributions", () => {
  const rows = [row("a", 20000)];
  expect(includedSipRows({ sips: rows, sipsIncluded: false })).toEqual([]);
  expect(includedSipRows({ sips: rows, sipsIncluded: true })).toBe(rows);
  expect(includedSipRows({ sips: rows })).toBe(rows);
  expect(rows[0].amount).toBe(20000);
});
