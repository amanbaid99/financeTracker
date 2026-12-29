import { expect, it } from "vitest";
import { lineIconKey } from "@/components/line-icon";

it("picks an icon from the line's name, else its type", () => {
  expect(lineIconKey("Rent", "expense")).toBe("home");
  expect(lineIconKey("Groceries", "expense")).toBe("cart");
  expect(lineIconKey("Utilities and phone", "expense")).toBe("bolt");
  expect(lineIconKey("HDFC EMI", "emi")).toBe("bank");
  // Named as an EMI, even when its type is still Expenses.
  expect(lineIconKey("ICICI EMI", "expense")).toBe("bank");
  expect(lineIconKey("Netflix", "personal")).toBe("tv");
  expect(lineIconKey("Something else", "expense")).toBe("receipt");
  expect(lineIconKey("Something else", "save")).toBe("piggy");
  expect(lineIconKey("Salary", "salary")).toBe("banknote");
  expect(lineIconKey("Save and invest", "invest")).toBe("trend");
  expect(lineIconKey("Personal", "personal")).toBe("wallet");
});
