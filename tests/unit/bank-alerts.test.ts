import { describe, expect, it } from "vitest";
import {
  bankCutoff,
  bankNow,
  parseBankAlert,
  parseBankBalance,
} from "@/lib/bank-alerts";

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

const upiIn = {
  id: "m4",
  from: "Kotak Bank <bankalerts@kotak.bank.in>",
  subject: "UPI credit received successfully.Check your transaction details.",
  date: "2026-12-11T10:19:33Z",
  body: `        Preheader text here

                          Transaction Alert

                          Dear Customer,

                          Rs.1200.00 has been successfully credited to your Kotak Bank Account ending 2077 on
                          11-12-26 from DEEPAK KUMAR under UPI Reference Number (RRN) 671127731236.

                          Need assistance?`,
};
// Real wording (12 Dec 2026), name changed.
const daily = {
  id: "m5",
  from: "Kotak Bank <bankalerts@kotak.bank.in>",
  subject: "Account Balance - Daily",
  date: "2026-12-12T00:30:10Z",
  body: `            Dear CUSTOMER,

            We wish to advise you that balance in your account XXXX2077 as on 12-DEC-2026 is

            Available Balance: INR 45063.81

            Combined Available Balance: INR 190063.81

            Warm Regards,

            Kotak Mahindra Bank Ltd`,
};

describe("bank alert emails", () => {
  it("reads a UPI credit as money in", () => {
    expect(parseBankAlert(upiIn)).toMatchObject({
      amount: 1200,
      kind: "credit",
      party: "DEEPAK KUMAR",
      account_last4: "2077",
    });
  });

  it("isn't fooled by the daily balance email", () => {
    expect(parseBankAlert(daily)).toBeNull();
    expect(parseBankBalance(upi)).toBeNull();
    expect(parseBankBalance(autopay)).toBeNull();
  });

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

describe("daily balance email", () => {
  it("reads the combined balance, as of when it was sent", () => {
    expect(parseBankBalance(daily)).toEqual({
      source_id: "m5",
      balance: 190064,
      account_last4: "2077",
      on: "2026-12-12",
      at: "2026-12-12T00:30:10.000Z",
    });
  });

  it("falls back to the available balance", () => {
    const body = daily.body.replace(/Combined.*\n/, "");
    expect(parseBankBalance({ ...daily, body })?.balance).toBe(45064);
  });

  it("skips other senders", () => {
    expect(
      parseBankBalance({ ...daily, from: "alerts@example.com" }),
    ).toBeNull();
  });

  it("matches the real 11 and 12 Dec emails with the payments between", () => {
    // 11 Dec email said 1,95,564; then +1,200 (11 Dec) and -6,700 at
    // 00:51 IST on 12 Dec, before the 12 Dec email at 06:00 IST.
    const at11 = "2026-12-11T00:20:21.000Z";
    const moves = [
      {
        id: "in",
        amount: 1200,
        kind: "credit" as const,
        party: null,
        at: "2026-12-11T10:19:33.000Z",
      },
      {
        id: "out",
        amount: 6700,
        kind: "debit" as const,
        party: null,
        at: "2026-12-11T19:21:21.000Z",
      },
    ];
    expect(bankNow(195564, at11, moves).balance).toBe(190064);
    expect(bankNow(190064, parseBankBalance(daily)!.at, moves).since).toEqual(
      [],
    );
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
