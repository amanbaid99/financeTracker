import { describe, expect, it } from "vitest";
import {
  howLong,
  personalMonths,
  goalFromWant,
  sortMind,
  wantDetail,
  wishlistGroups,
  wishlistNudge,
  wishlistTotals,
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

describe("wishlist", () => {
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
  const items: MindItem[] = [
    want("electric guitar", 40000, "2026-10-01"),
    want("Cult membership", 20000, "2026-12-15"),
    want("Trip", null, "2026-12-18"),
    want("Desk", 8000, "2026-11-20"),
    want("Watch", 15000, "2026-11-01", "goal"),
    want("Shoes", 5000, "2026-11-05", "handled"),
    { ...want("Job", null, "2026-09-01"), kind: "worry" },
  ];

  it("splits wants into ready (a month or more), cooling off and past", () => {
    const { ready, cooling, past } = wishlistGroups(items, today);
    expect(ready.map((i) => i.text)).toEqual(["electric guitar", "Desk"]);
    expect(cooling.map((i) => i.text)).toEqual(["Cult membership", "Trip"]);
    expect(past.map((i) => i.text)).toEqual(["Shoes", "Watch"]);
  });

  it("says how long each want has waited and what it's worth", () => {
    const [guitar, cult, trip] = items;
    expect(wantDetail(guitar, 30000, today)).toBe(
      "Waited 3 months · about a month of Personal",
    );
    expect(wantDetail(cult, 30000, today)).toBe(
      "Added 5 days ago · about half a month of Personal",
    );
    expect(wantDetail(trip, 30000, today)).toBe(
      "Added 2 days ago · no price yet",
    );
    expect(wantDetail(want("Bag", null, today), 0, today)).toBe(
      "Added today · no price yet",
    );
    expect(wantDetail(want("Bag", 900, "2026-12-19"), 0, today)).toBe(
      "Added yesterday",
    );
  });

  it("adds up open wants only", () => {
    expect(wishlistTotals(items, 30000)).toEqual({
      count: 4,
      total: 68000,
      unpriced: 1,
      size: "About 2 months of Personal",
    });
    expect(wishlistTotals([], 30000)).toEqual({
      count: 0,
      total: 0,
      unpriced: 0,
      size: null,
    });
  });

  it("nudges about the longest-held want, once it has waited a month", () => {
    expect(wishlistNudge(items, today)?.text).toBe(
      "Electric guitar has waited 3 months. Still want it?",
    );
    expect(
      wishlistNudge([want("Guitar", null, "2026-12-01")], today),
    ).toBeNull();
  });

  it("fills a new goal from a want", () => {
    expect(goalFromWant(want("Guitar", 40000, today))).toBe(
      "/goals/new?name=Guitar&target=40000&from=Guitar",
    );
    expect(goalFromWant(want("Trip", null, today))).toBe(
      "/goals/new?name=Trip&from=Trip",
    );
  });
});
