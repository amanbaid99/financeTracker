import { describe, expect, it } from "vitest";
import {
  liveOutstanding,
  parseCardAlert,
  type AlertEmail,
} from "@/lib/card-alerts";

// Shortened copies of real alert emails, card endings changed.
const email = (over: Partial<AlertEmail>): AlertEmail => ({
  id: "msg1",
  from: "x@example.com",
  subject: "",
  date: "2026-12-03T03:27:05Z",
  body: "",
  ...over,
});

const SBI = email({
  from: "SBI Card Transaction Alert <onlinesbicard@sbicard.com>",
  body: "| Dear Cardholder, This is to inform you that,Rs.270.00 spent on your SBI Credit Card ending 1111 at SWIGGYINSTAMARTE on 03/12/26. Trxn. not done by you? |",
});
const HDFC = email({
  id: "msg2",
  from: "HDFC Bank InstaAlerts <alerts@hdfcbank.bank.in>",
  date: "2026-12-02T17:19:17Z",
  body: "| Dear Customer, Greetings from HDFC Bank. We would like to inform you that *Rs. 6,034.50* has been debited from your HDFC Bank Credit Card ending *2222* towards *SwiggyLimited* on *02 Dec, 2026 at 22:49:11*. To check",
});
const HSBC = email({
  id: "msg3",
  from: "hsbc@hsbc.bank.in",
  date: "2026-12-02T19:20:09Z",
  body: "| Dear Customer, We’re writing to confirm that your HSBC Credit Card xx3333 was used for a transaction of INR 3788.00 at SHARK CLUB RESTAURENT on 03/12/26. Available limit: INR 183664.04 Amount due: INR 106335.96 If you",
});

describe("parseCardAlert", () => {
  it("reads an SBI Card alert", () => {
    expect(parseCardAlert(SBI)).toEqual({
      source_id: "msg1",
      last4: "1111",
      amount: 270,
      kind: "spend",
      merchant: "SWIGGYINSTAMARTE",
      happened_at: "2026-12-03T03:27:05.000Z",
    });
  });

  it("reads an HDFC alert with stars and commas, rounding paise", () => {
    expect(parseCardAlert(HDFC)).toMatchObject({
      last4: "2222",
      amount: 6035,
      merchant: "SwiggyLimited",
    });
  });

  it("reads an HSBC alert", () => {
    expect(parseCardAlert(HSBC)).toMatchObject({
      last4: "3333",
      amount: 3788,
      merchant: "SHARK CLUB RESTAURENT",
    });
  });

  it("ignores the right text from the wrong sender", () => {
    expect(
      parseCardAlert({ ...SBI, from: "alerts@sbicard.com.evil.in" }),
    ).toBeNull();
    expect(parseCardAlert({ ...HSBC, from: "someone@gmail.com" })).toBeNull();
  });

  it("ignores emails it can't read", () => {
    expect(
      parseCardAlert(
        email({
          from: "statements@sbicard.com",
          body: "Your statement is attached.",
        }),
      ),
    ).toBeNull();
    expect(parseCardAlert({ ...SBI, date: "not a date" })).toBeNull();
  });
});

describe("liveOutstanding", () => {
  const spends = [
    {
      id: "a",
      amount: 500,
      kind: "spend" as const,
      merchant: null,
      at: "2026-12-03T04:00:00.000Z",
    },
    {
      id: "b",
      amount: 200,
      kind: "spend" as const,
      merchant: null,
      at: "2026-12-03T10:00:00+00:00",
    },
    {
      id: "c",
      amount: 300,
      kind: "credit" as const,
      merchant: null,
      at: "2026-12-03T11:00:00Z",
    },
  ];

  it("adds spends after the typed time and takes off credits", () => {
    const r = liveOutstanding(10_000, "2026-12-03T05:00:00+00:00", spends);
    expect(r.amount).toBe(9_900);
    expect(r.since.map((s) => s.id)).toEqual(["c", "b"]);
  });

  it("counts nothing before the typed time or with no time", () => {
    expect(liveOutstanding(10_000, "2026-12-04T00:00:00Z", spends).amount).toBe(
      10_000,
    );
    expect(liveOutstanding(10_000, null, spends).since).toEqual([]);
  });

  it("never goes below zero", () => {
    expect(liveOutstanding(100, "2026-12-03T10:30:00Z", spends).amount).toBe(0);
  });
});
