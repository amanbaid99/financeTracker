import { expect, it } from "vitest";
import {
  cashflowTillSalary,
  lastWorkingDay,
  nextOn,
  nextSalary,
} from "@/lib/cashflow";
import type { Payable } from "@/lib/money-status";

it("finds the salary on the last working day of the month", () => {
  // 31 Jan 2027 is a Sunday: salary on Friday the 29th.
  expect(lastWorkingDay(2027, 1)).toBe("2027-01-29");
  expect(lastWorkingDay(2027, 3)).toBe("2027-03-31");
  expect(nextSalary("2027-01-12")).toBe("2027-01-29");
  // On salary day it has landed: the next one is next month's.
  expect(nextSalary("2027-01-29")).toBe("2027-02-26");
  expect(nextOn("2027-01-12", 5)).toBe("2027-02-05");
  expect(nextOn("2027-01-12", 18)).toBe("2027-01-18");
});

const bill = (name: string, due: string, amount: number): Payable => ({
  key: `bill-${name}`,
  kind: "bill",
  id: name,
  name,
  detail: "Jan 2027 bill",
  amount,
  due,
});

it("counts only what goes out on its own before the salary", () => {
  const base = {
    bank: 100000,
    loans: [],
    budgetLines: [{ id: "r", name: "Rent", amount: 23000, day: 1 }],
    sips: 30000,
    sipDay: 5,
  };
  // Mid-month: the 18th's card bill is due; rent and SIPs come after salary.
  const mid = cashflowTillSalary({
    ...base,
    payables: [
      bill("HDFC", "2027-01-18", 20000),
      bill("SBI", "2027-02-10", 9000),
    ],
    today: "2027-01-12",
  });
  expect(mid.salaryOn).toBe("2027-01-29");
  expect(mid.rows.map((r) => r.name)).toEqual(["HDFC"]);
  expect(mid.left).toBe(80000);
  // Just after salary: rent on the 1st, SIPs on the 5th and the 10th's bill.
  const after = cashflowTillSalary({
    ...base,
    payables: [bill("SBI", "2027-02-10", 9000)],
    today: "2027-01-29",
  });
  expect(after.rows.map((r) => [r.name, r.date])).toEqual([
    ["Rent", "2027-02-01"],
    ["SIPs", "2027-02-05"],
    ["SBI", "2027-02-10"],
  ]);
  expect(after.left).toBe(100000 - 23000 - 30000 - 9000);
  // SIPs that start later don't count before their start.
  const later = cashflowTillSalary({
    ...base,
    payables: [],
    sipStart: "2027-03-01",
    today: "2027-01-29",
  });
  expect(later.rows.map((r) => r.name)).toEqual(["Rent"]);
});
