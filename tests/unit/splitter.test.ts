import { describe, expect, it } from "vitest";
import {
  balance,
  balanceFor,
  checkDrafts,
  draftToEntry,
  effectFor,
  entryEffect,
  matchingSpends,
  numbersIn,
  ownerShareFrom,
  scrubForAi,
  whoPaid,
  type SplitEntry,
} from "@/lib/splitter";

const e = (p: Partial<SplitEntry>): SplitEntry => ({
  id: "x",
  personId: "p",
  kind: "expense",
  note: "Dinner",
  amount: 1800,
  paidBy: "owner",
  ownerShare: 900,
  date: "2027-01-01",
  spend: null,
  by: "owner",
  ...p,
});

describe("Splitter balance", () => {
  it("adds up expenses and settle-ups from the owner's side", () => {
    const list = [
      e({}), // owner paid 1800, half each: she owes 900
      e({ paidBy: "member", amount: 600, ownerShare: 300 }), // owner owes 300
      e({ ownerShare: 0, amount: 500 }), // all hers, owner paid: she owes 500
      e({ kind: "settle", paidBy: "member", amount: 400, ownerShare: null }),
    ];
    expect(list.map(entryEffect)).toEqual([900, -300, 500, -400]);
    expect(balance(list)).toBe(700);
    expect(balanceFor(list, "member")).toBe(-700);
  });

  it("an owner paying the member back raises what she owes", () => {
    expect(
      entryEffect(
        e({ kind: "settle", paidBy: "owner", amount: 200, ownerShare: null }),
      ),
    ).toBe(200);
  });

  it("reads each side's words", () => {
    const x = e({ paidBy: "member" });
    expect(whoPaid(x, "owner", "Riya")).toBe("Riya paid");
    expect(whoPaid(x, "member", "Aman")).toBe("You paid");
    expect(effectFor(x, "member")).toBe(900);
    const s = e({ kind: "settle", paidBy: "member", ownerShare: null });
    expect(whoPaid(s, "owner", "Riya")).toBe("Riya paid you");
    expect(whoPaid(s, "member", "Aman")).toBe("You paid Aman");
  });
});

describe("ownerShareFrom", () => {
  it("turns the viewer's split into the owner's share", () => {
    expect(ownerShareFrom(1801, "half", "owner")).toBe(901);
    expect(ownerShareFrom(1801, "half", "member")).toBe(900);
    expect(ownerShareFrom(1000, "all_theirs", "owner")).toBe(0);
    expect(ownerShareFrom(1000, "all_theirs", "member")).toBe(1000);
    expect(ownerShareFrom(1000, "all_mine", "member")).toBe(0);
    expect(ownerShareFrom(1000, "custom", "member", 300)).toBe(700);
    expect(ownerShareFrom(1000, "custom", "owner", 1200)).toBeNull();
    expect(ownerShareFrom(1000, "custom", "owner", null)).toBeNull();
  });
});

describe("text to entries", () => {
  it("hides emails, phone and card numbers", () => {
    expect(
      scrubForAi(
        "sent to a@b.in 9876543210 card 4111 1111 1111 1111 dinner 1800",
      ),
    ).toBe("sent to [email] [phone] card [number] dinner 1800");
  });

  it("reads numbers with commas and k", () => {
    expect([...numbersIn("rent 23,000 and 1.8k dinner, 2 lakh")]).toEqual(
      expect.arrayContaining([23000, 1800, 200000]),
    );
  });

  it("keeps only drafts whose numbers are in the text", () => {
    const text = "dinner 1800 I paid half each, she paid 600 for cab";
    const got = checkDrafts(
      {
        entries: [
          {
            kind: "expense",
            note: "Dinner",
            amount: 1800,
            paid_by: "me",
            split: "half",
            date: "2027-01-01",
          },
          {
            kind: "expense",
            note: "Cab",
            amount: 600,
            paid_by: "them",
            split: "half",
          },
          {
            kind: "expense",
            note: "Made up",
            amount: 999,
            paid_by: "me",
            split: "half",
          },
          {
            kind: "expense",
            note: "Bad split",
            amount: 1800,
            paid_by: "me",
            split: "thirds",
          },
        ],
      },
      text,
      "2027-01-02",
    );
    expect(got).toEqual([
      {
        kind: "expense",
        note: "Dinner",
        amount: 1800,
        paidBy: "me",
        mode: "half",
        myShare: null,
        date: "2027-01-01",
      },
      {
        kind: "expense",
        note: "Cab",
        amount: 600,
        paidBy: "them",
        mode: "half",
        myShare: null,
        date: "2027-01-02",
      },
    ]);
  });

  it("checks custom shares and dates", () => {
    const text = "groceries 1500, my part 500";
    const got = checkDrafts(
      {
        entries: [
          {
            kind: "expense",
            note: "Groceries",
            amount: 1500,
            paid_by: "me",
            split: "custom",
            my_share: 500,
            date: "2030-01-01",
          },
          {
            kind: "expense",
            note: "Groceries",
            amount: 1500,
            paid_by: "me",
            split: "custom",
            my_share: 700,
          },
        ],
      },
      text,
      "2027-01-02",
    );
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ myShare: 500, date: "2027-01-02" });
    expect(checkDrafts(null, text, "2027-01-02")).toEqual([]);
    expect(checkDrafts({ entries: "no" }, text, "2027-01-02")).toEqual([]);
  });

  it("turns a draft into the owner's side", () => {
    const d = {
      kind: "expense" as const,
      note: "Cab",
      amount: 600,
      paidBy: "me" as const,
      mode: "all_theirs" as const,
      myShare: null,
      date: "2027-01-01",
    };
    // The member wrote it: she paid, it was all for the owner.
    expect(draftToEntry(d, "member")).toMatchObject({
      paidBy: "member",
      ownerShare: 600,
    });
    expect(draftToEntry(d, "owner")).toMatchObject({
      paidBy: "owner",
      ownerShare: 0,
    });
    expect(draftToEntry({ ...d, kind: "settle" }, "member")).toMatchObject({
      paidBy: "member",
      ownerShare: null,
    });
  });
});

describe("matchingSpends", () => {
  it("finds the owner's spend of the same amount within 3 days", () => {
    const spends = [
      {
        source: "card" as const,
        id: "a",
        name: "SWIGGY",
        amount: 1800,
        date: "2026-12-30",
      },
      {
        source: "card" as const,
        id: "b",
        name: "ZOMATO",
        amount: 1800,
        date: "2027-01-01",
      },
      {
        source: "bank" as const,
        id: "c",
        name: "X",
        amount: 1801,
        date: "2026-12-31",
      },
      {
        source: "card" as const,
        id: "d",
        name: "Y",
        amount: 1800,
        date: "2026-12-20",
      },
      {
        source: "card" as const,
        id: "e",
        name: "Z",
        amount: 1700,
        date: "2027-01-01",
      },
    ];
    expect(
      matchingSpends(
        { amount: 1800, date: "2027-01-01" },
        spends,
        new Set(["card:a"]),
      ).map((s) => s.id),
    ).toEqual(["b", "c"]);
  });
});
