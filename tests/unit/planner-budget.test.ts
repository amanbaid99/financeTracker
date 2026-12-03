import { it, expect } from "vitest";
import { savedBudgetInputs } from "@/lib/planner-budget";
import { budget } from "@/lib/budget";
import { toSheet } from "@/lib/simple-budget";
const loan = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Loan",
  emi: 10000,
};
it("the saved budget supplies SIP capacity, counting personal costs and EMIs from loans once", () => {
  const sheet = toSheet({
    salary: 170000,
    fixed: [{ id: "rent", name: "Rent", amount: 58015 }],
    save: 61985,
    lines: [],
    fundIds: [],
    emiOverrides: {},
  });
  const inputs = savedBudgetInputs(sheet, [loan])!;
  const result = budget({ ...inputs, sips: 20000 });
  expect(result).toMatchObject({
    income: 170000,
    costs: 98015,
    emis: 10000,
    planMonthly: 61985,
  });
  expect(result.free).toBe(41985);
});
it("missing or broken budgets", () => {
  expect(savedBudgetInputs(null, [])).toBeNull();
  expect(() => savedBudgetInputs({ invalid: true }, [])).toThrow();
});
