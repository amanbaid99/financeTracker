import { describe, expect, it } from "vitest";
import { bankCutoff, bankNow, parseBankAlert } from "@/lib/bank-alerts";

// Real Kotak wording (10 Dec 2026), with layout spaces as the email has them.
const upi = {
  id: "m1",
  from: "Kotak Bank <bankalerts@kotak.bank.in>",
  subject:
    "Alert: UPI debit transaction successful. Check your transaction details",
  date: "2026-12-10T05:19:34Z",
  body: `        Preheader text here

                          Transaction Alert

                          Dear Customer,

                          Rs.102.00 has been successfully debited from your Kotak Bank Account ending 2077 on
                          10-12-26 to MOHMMAD AAKIB under UPI Reference Number (RRN) 331851083929.

                          Need assistance?`,
};
const neft = {
  id: "m2",
  from: "bankalerts@kotak.bank.in",
  subject: "Payment Received",
  date: "2026-12-08T02:51:31Z",
  body: `Dear Customer ,

Rs. 189736.54 has been credited to your Kotak Bank a/c XX2077 on 08-DEC-2026 08:05:11 via NEFT transaction from DSP MUTUAL FUND REDEMPTION AC. Your Unique Transaction Reference Number (UTR) is: CITIN26772214123.

*Details of your transaction:*

| * AMOUNT : * | INR 189736.54 |`,
};
const autopay = {
  id: "m3",
  from: "bankalerts@kotak.bank.in",
  subject: "Kotak BillPay - AutoPay Due Alert",
  date: "2026-12-09T03:20:39Z",
  body: "Dear Customer,\n\nAmount of INR. 19530.00 for ICICI Credit card is scheduled for payment on 14-Dec-2026.",
};

describe("bank alert emails", () => {
  it("reads a UPI payment as money out", () => {
    expect(parseBankAlert(upi)).toEqual({
      source_id: "m1",
      amount: 102,
      kind: "debit",
      party: "MOHMMAD AAKIB",
      account_last4: "2077",
      happened_at: "2026-12-10T05:19:34.000Z",
    });
  });

  it("reads money received, rounded to rupees", () => {
    expect(parseBankAlert(neft)).toMatchObject({
      amount: 189737,
      kind: "credit",
      party: "DSP MUTUAL FUND REDEMPTION AC",
      account_last4: "2077",
    });
  });

  it("skips AutoPay reminders and other senders", () => {
    expect(parseBankAlert(autopay)).toBeNull();
    expect(parseBankAlert({ ...upi, from: "alerts@example.com" })).toBeNull();
  });
});

describe("bank balance now", () => {
  const moves = [
    {
      id: "a",
      amount: 500,
      kind: "debit" as const,
      party: "X",
      at: "2026-12-09T10:00:00.000Z",
    },
    {
      id: "b",
      amount: 102,
      kind: "debit" as const,
      party: "Y",
      at: "2026-12-10T05:19:34.000Z",
    },
    {
      id: "c",
      amount: 1000,
      kind: "credit" as const,
      party: "Z",
      at: "2026-12-10T06:00:00.000Z",
    },
  ];

  it("counts only what came after the balance was typed", () => {
    const now = bankNow(50000, "2026-12-10T00:00:00.000Z", moves);
    expect(now.balance).toBe(50000 - 102 + 1000);
    expect(now.out).toBe(102);
    expect(now.in).toBe(1000);
    expect(now.since.map((m) => m.id)).toEqual(["c", "b"]);
  });

  it("starts after the typed day when there's no time", () => {
    // Typed on 9 Dec: the 9 Dec payment is already in it.
    expect(bankCutoff(null, "2026-12-09")).toBe("2026-12-09T18:29:59.999Z");
    expect(bankNow(50000, bankCutoff(null, "2026-12-09"), moves).balance).toBe(
      50898,
    );
  });

  it("has no balance until one is typed", () => {
    expect(bankNow(null, null, moves).balance).toBeNull();
  });
});
