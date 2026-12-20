import { describe, expect, it } from "vitest";
import { personalMonths, sortMind, type MindItem } from "@/lib/mind";

describe("personalMonths", () => {
  it("is empty without a price or Personal", () => {
    expect(personalMonths(null, 30000)).toBeNull();
    expect(personalMonths(40000, 0)).toBeNull();
  });
  it("sizes a price against a month of Personal", () => {
    expect(personalMonths(5000, 30000)).toBe(
      "A small part of one month's Personal",
    );
    expect(personalMonths(15000, 30000)).toBe("About half a month of Personal");
    expect(personalMonths(30000, 30000)).toBe("About a month of Personal");
    expect(personalMonths(60000, 30000)).toBe("About 2 months of Personal");
    expect(personalMonths(1500000, 30000)).toBe("About 4 years of Personal");
  });
});

describe("sortMind", () => {
  const item = (id: string, status: MindItem["status"], at: string) =>
    ({
      id,
      text: id,
      kind: "want",
      price: null,
      fix: null,
      status,
      createdAt: at,
    }) satisfies MindItem;
  it("puts open notes first, newest on top", () => {
    const { open, done } = sortMind([
      item("a", "open", "2026-12-01"),
      item("b", "handled", "2026-12-02"),
      item("c", "open", "2026-12-03"),
      item("d", "goal", "2026-12-04"),
    ]);
    expect(open.map((i) => i.id)).toEqual(["c", "a"]);
    expect(done.map((i) => i.id)).toEqual(["d", "b"]);
  });
});
