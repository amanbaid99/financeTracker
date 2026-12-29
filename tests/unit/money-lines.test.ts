import { describe, expect, it } from "vitest";
import { moneyLine } from "@/lib/money-lines";

describe("moneyLine", () => {
  it("is the same all day and changes the next day", () => {
    expect(moneyLine("2026-12-22")).toBe(moneyLine("2026-12-22"));
    expect(moneyLine("2026-12-23")).not.toBe(moneyLine("2026-12-22"));
  });

  it("has no em dashes, like all UI copy", () => {
    for (let d = 1; d <= 31; d++)
      expect(moneyLine(`2026-01-${String(d).padStart(2, "0")}`)).not.toMatch(
        /\u2014/,
      );
  });
});
