import { describe, expect, it } from "vitest";
import {
  howLong,
  personalMonths,
  ADVICE_MIN,
  goalFromWant,
  guessWantCategory,
  wantAdvice,
  sortMind,
  wantDetail,
  wishlistByCategory,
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
      category: "other",
      worth: null,
      doneOn: null,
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
    category: "other",
    worth: null,
    doneOn: status === "open" ? null : addedOn,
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
    // Cheapest first in each group, no price last.
    expect(ready.map((i) => i.text)).toEqual(["Desk", "electric guitar"]);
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

describe("wantAdvice", () => {
  const bought = (
    id: string,
    category: MindItem["category"],
    price: number | null,
    worth: boolean | null,
    addedOn: string,
    doneOn: string,
  ): MindItem => ({
    id,
    text: id,
    kind: "want",
    price,
    fix: null,
    status: "handled",
    createdAt: addedOn,
    addedOn,
    category,
    worth,
    doneOn,
  });
  // Gadgets: 3 of 4 worth it. Clothes: 0 of 3 rated (c4 unanswered, s1
  // skipped, so neither counts). Bought within a month: 1 of 5.
  const history: MindItem[] = [
    bought("g1", "gadget", 40000, true, "2026-08-01", "2026-09-15"),
    bought("g2", "gadget", 25000, true, "2026-09-01", "2026-10-10"),
    bought("g3", "gadget", 3000, true, "2026-10-01", "2026-10-03"),
    bought("g4", "gadget", 2000, false, "2026-10-05", "2026-10-06"),
    bought("c1", "clothes", 4000, false, "2026-11-01", "2026-11-02"),
    bought("c2", "clothes", 3000, false, "2026-11-05", "2026-11-06"),
    bought("c3", "clothes", 5000, false, "2026-11-10", "2026-11-12"),
    bought("c4", "clothes", 9000, null, "2026-11-10", "2026-11-12"),
    {
      ...bought("s1", "clothes", 1000, null, "2026-11-10", "2026-11-12"),
      status: "skipped",
    },
  ];

  it("stays quiet without enough rated buys", () => {
    expect(ADVICE_MIN).toBe(3);
    expect(
      wantAdvice(
        { category: "gadget", price: 1000, days: 0 },
        history.slice(0, 2),
        30000,
      ),
    ).toBeNull();
    expect(
      wantAdvice({ category: "home", price: null, days: 40 }, history, 30000),
    ).toBeNull();
  });

  it("leans yes when past gadgets and long waits paid off", () => {
    expect(
      wantAdvice(
        { category: "gadget", price: 30000, days: 45 },
        history,
        30000,
      ),
    ).toEqual({
      verdict: "yes",
      headline: "Past you says: likely worth it.",
      lines: ["You found 3 of 4 gadgets worth it."],
    });
  });

  it("leans skip for clothes bought quickly", () => {
    expect(
      wantAdvice({ category: "clothes", price: 2000, days: 0 }, history, 30000),
    ).toEqual({
      verdict: "no",
      headline: "Past you says: maybe skip this one.",
      lines: [
        "You found 0 of 3 clothes buys worth it.",
        "Things you bought within a month: worth it 1 of 5 times.",
        "Smaller buys: worth it 1 of 5 times.",
      ],
    });
  });

  it("is split when the patterns disagree", () => {
    const advice = wantAdvice(
      { category: "gadget", price: 2000, days: 0 },
      history,
      30000,
    );
    expect(advice?.verdict).toBe("mixed");
    expect(advice?.headline).toBe("Past you is split on this one.");
  });
});

describe("wishlist by type", () => {
  const want = (
    id: string,
    category: MindItem["category"],
    price: number | null,
    status: MindItem["status"] = "open",
  ) =>
    ({
      id,
      text: id,
      kind: "want",
      price,
      fix: null,
      status,
      createdAt: "2026-12-01",
      addedOn: "2026-12-01",
      category,
      worth: null,
      doneOn: null,
    }) satisfies MindItem;

  it("guesses the type from the name", () => {
    expect(guessWantCategory("Electric guitar")).toBe("hobby");
    expect(guessWantCategory("New AirPods")).toBe("gadget");
    expect(guessWantCategory("Running shoes")).toBe("clothes");
    expect(guessWantCategory("Ladakh trip")).toBe("trip");
    expect(guessWantCategory("Air purifier")).toBe("home");
    expect(guessWantCategory("Something nice")).toBeNull();
  });

  it("puts open wants in one card per type, cheapest first", () => {
    const cards = wishlistByCategory([
      want("watch", "gadget", 20000),
      want("guitar", "hobby", 40000),
      want("phone", "gadget", 5000),
      want("old", "gadget", 100, "handled"),
    ]);
    expect(cards.map((c) => c.id)).toEqual(["gadget", "hobby"]);
    expect(cards[0].items.map((i) => i.id)).toEqual(["phone", "watch"]);
    expect(cards[0].label).toBe("Gadget");
  });
});
