import { describe, expect, it } from "vitest";
import {
  howLong,
  personalMonths,
  sortMind,
  wishlistSummary,
  type MindItem,
} from "@/lib/mind";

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
      addedOn: at,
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

describe("howLong", () => {
  it("reads as plain words", () => {
    expect(howLong(0)).toBe("a day");
    expect(howLong(5)).toBe("5 days");
    expect(howLong(21)).toBe("3 weeks");
    expect(howLong(70)).toBe("2 months");
    expect(howLong(400)).toBe("a year");
  });
});

describe("wishlistSummary", () => {
  const want = (
    text: string,
    price: number | null,
    addedOn: string,
    status: MindItem["status"] = "open",
  ): MindItem => ({
    id: text,
    text,
    kind: "want",
    price,
    fix: null,
    status,
    createdAt: addedOn,
    addedOn,
  });
  const today = "2026-12-20";

  it("says so when the list is empty, and ignores worries", () => {
    const worry: MindItem = { ...want("Job", null, today), kind: "worry" };
    expect(wishlistSummary([worry], 30000, today)).toEqual([
      "Nothing on your wishlist right now. When you catch yourself wanting something, add it here.",
    ]);
  });

  it("adds up prices against Personal and points at a long-held want", () => {
    expect(
      wishlistSummary(
        [
          want("electric guitar", 40000, "2026-10-01"),
          want("Cult membership", 20000, "2026-12-15"),
          want("Trip", null, "2026-12-18"),
          want("Watch", 15000, "2026-11-01", "goal"),
        ],
        30000,
        today,
      ),
    ).toEqual([
      "You have 3 things on your wishlist.",
      "The 2 with a price come to ₹60,000, about 2 months of Personal.",
      "Electric guitar has been here 3 months. If you still want it, it may be worth making it a goal.",
      "One want has become a goal so far.",
    ]);
  });

  it("asks for prices and patience when everything is new", () => {
    expect(
      wishlistSummary(
        [want("Guitar", null, "2026-12-18"), want("Shoes", null, "2026-12-19")],
        30000,
        today,
      ),
    ).toEqual([
      "You have 2 things on your wishlist.",
      "None has a price yet. Add a rough one to see how it fits your budget.",
      "Everything here is fairly new. Give it a few weeks: the wants that stay are the ones worth planning for.",
    ]);
  });

  it("names the cheapest when there's room", () => {
    const lines = wishlistSummary(
      [want("Guitar", 40000, "2026-12-10"), want("Shoes", 5000, "2026-12-12")],
      30000,
      today,
    );
    expect(lines[1]).toBe(
      "Together they come to ₹45,000, about 2 months of Personal.",
    );
    expect(lines[3]).toBe("The easiest to get is Shoes at ₹5,000.");
  });
});
