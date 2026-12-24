import { describe, expect, it } from "vitest";
import { alertMessages } from "@/lib/alert-push";

const spend = (amount: number, merchant: string | null = "SWIGGY") => ({
  amount,
  kind: "spend",
  merchant,
  card: "SBI",
});

describe("alertMessages", () => {
  it("is empty when nothing is new", () => {
    expect(alertMessages([], [])).toEqual([]);
  });

  it("sends one per spend or payment, up to three", () => {
    expect(
      alertMessages(
        [
          spend(270),
          { amount: 500, kind: "credit", merchant: null, card: "HDFC" },
        ],
        [{ amount: 5000, kind: "debit", party: "Landlord" }],
      ),
    ).toEqual([
      { title: "₹270 on SBI", body: "SWIGGY", url: "/cards/spends" },
      { title: "₹500 back on HDFC", body: "Card refund", url: "/cards/spends" },
      { title: "₹5,000 out of your bank", body: "Landlord", url: "/cards" },
    ]);
  });

  it("fills in a body when the email had no merchant or party", () => {
    expect(
      alertMessages(
        [spend(99, " ")],
        [{ amount: 1, kind: "credit", party: null }],
      ),
    ).toEqual([
      { title: "₹99 on SBI", body: "Card spend", url: "/cards/spends" },
      { title: "₹1 into your bank", body: "Bank account", url: "/cards" },
    ]);
  });

  it("sends one summary when more than three arrive at once", () => {
    const out = alertMessages(
      [spend(100), spend(200), spend(150000)],
      [
        { amount: 1000, kind: "debit", party: null },
        { amount: 250000, kind: "credit", party: "Salary" },
      ],
    );
    expect(out).toEqual([
      {
        title: "5 new from your emails",
        body: "₹1,50,300 on cards (3 spends), ₹1,000 out of your bank, ₹2,50,000 into your bank.",
        url: "/cards/spends",
        tag: "alerts",
      },
    ]);
  });

  it("opens Status when a summary is only bank payments", () => {
    const bank = Array.from({ length: 4 }, () => ({
      amount: 10,
      kind: "debit",
      party: null,
    }));
    expect(alertMessages([], bank)[0]).toMatchObject({
      body: "₹40 out of your bank.",
      url: "/cards",
    });
  });
});
