import { describe, expect, it } from "vitest";
import {
  addScheduledEmis,
  budgetSheetSchema,
  emptyBudgetSheet,
  readBudgetSheet,
  type BudgetSheetRow,
} from "@/lib/budget-sheet";

const loanId = "00000000-0000-4000-8000-000000000090";
const loans = [{ id: loanId, name: "My loan", emi: 10000 }];
const row = (mode: BudgetSheetRow["mode"], value: number): BudgetSheetRow => ({
  id: "row",
  name: "Savings",
  category: "savings",
  mode,
  value,
  loanId: null,
});
describe("manual budget sheet", () => {
  it("adds every active EMI once as a fixed expense and remembers removals", () => {
    const plan = addScheduledEmis(emptyBudgetSheet(100000), loans);
    expect(plan.rows).toHaveLength(1);
    expect(plan.rows[0]).toMatchObject({
      category: "fixed",
      mode: "amount",
      value: 10000,
      loanId,
    });
    expect(addScheduledEmis(plan, loans).rows).toHaveLength(1);
    const edited = { ...plan, rows: [{ ...plan.rows[0], value: 9000 }] };
    expect(addScheduledEmis(edited, loans).rows[0].value).toBe(9000);
    expect(
      addScheduledEmis({ ...plan, rows: [], excludedLoanIds: [loanId] }, loans)
        .rows,
    ).toEqual([]);
    expect(addScheduledEmis(plan, []).rows).toEqual([]);
  });
  it("rejects malformed entries, duplicate rows/loans and unsafe calculated amounts", () => {
    for (const r of [
      row("amount", -1),
      row("amount", 1.5),
      row("percent", Infinity),
      row("percent", 1.111),
      row("percent", 10000),
    ]) {
      expect(
        budgetSheetSchema.safeParse({ ...emptyBudgetSheet(1e9), rows: [r] })
          .success,
      ).toBe(false);
    }
    const r = row("amount", 1);
    expect(
      budgetSheetSchema.safeParse({ ...emptyBudgetSheet(100), rows: [r, r] })
        .success,
    ).toBe(false);
    expect(readBudgetSheet({ version: 9 }, 100000, loans)).toBeNull();
  });
});
