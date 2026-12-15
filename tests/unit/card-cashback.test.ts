import { describe, expect, it } from "vitest";
import type { CashbackSpend } from "@/lib/card-alerts";
import {
  bucketFor,
  cashbackPreset,
  cashbackSchema,
  cashbackUse,
  daysLeft,
  hasCashbackPage,
  monthRange,
  NO_CASHBACK,
  readCashback,
} from "@/lib/card-cashback";

const sbi = cashbackPreset("SBI PhonePe");
const millennia = cashbackPreset("HDFC Millennia");

let n = 0;
const spend = (
  amount: number,
  merchant: string,
  extra: Partial<CashbackSpend> = {},
): CashbackSpend => ({
  id: `s${++n}`,
  amount,
  kind: "spend",
  merchant,
  at: "2026-12-05T10:00:00Z",
  viaUpi: false,
  bucket: null,
  ...extra,
});

describe("cashback presets", () => {
  it("are valid and match the bank terms the owner shared", () => {
    expect(cashbackSchema.safeParse(sbi).success).toBe(true);
    expect(cashbackSchema.safeParse(millennia).success).toBe(true);
    const sbiCaps = Object.fromEntries(
      sbi.map((b) => [b.key, [b.rateBps, b.cap]]),
    );
    expect(sbiCaps).toEqual({
      bills: [1000, 1500],
      upi: [100, 2000],
      online: [500, 1000],
    });
    expect(millennia.map((b) => [b.rateBps, b.cap])).toEqual([
      [500, 1000],
      [100, 1000],
    ]);
  });

  it("gives the page only to the owner's two cashback cards", () => {
    expect(hasCashbackPage("SBI PhonePe")).toBe(true);
    expect(hasCashbackPage("HDFC Millennia")).toBe(true);
    expect(hasCashbackPage("HSBC TravelOne")).toBe(false);
  });
});

describe("bucketFor", () => {
  it("sorts SBI spends: UPI, PhonePe bills, then online", () => {
    expect(
      bucketFor(spend(388, "THESOUTHSTATION", { viaUpi: true }), sbi),
    ).toBe("upi");
    expect(bucketFor(spend(500, "PHONEPE BILLPAY"), sbi)).toBe("bills");
    expect(bucketFor(spend(238, "BLINKMERCEPVTLTD"), sbi)).toBe("online");
  });

  it("matches Millennia partners whatever the spacing", () => {
    expect(bucketFor(spend(6034, "SwiggyLimited"), millennia)).toBe("partners");
    expect(bucketFor(spend(100, "TATA CLIQ"), millennia)).toBe("partners");
    expect(bucketFor(spend(100, "STAR BAZAAR"), millennia)).toBe("other");
  });

  it("keeps a bucket the owner chose, or no cashback", () => {
    expect(bucketFor(spend(100, "SWIGGY", { bucket: "upi" }), sbi)).toBe("upi");
    expect(bucketFor(spend(100, "RENT", { bucket: NO_CASHBACK }), sbi)).toBe(
      NO_CASHBACK,
    );
    // A bucket that was since removed: back to the card's rules.
    expect(bucketFor(spend(100, "SWIGGY", { bucket: "gone" }), sbi)).toBe(
      "online",
    );
  });

  it("is no cashback when nothing fits and there's no catch-all", () => {
    expect(bucketFor(spend(100, "X"), [millennia[0]])).toBe(NO_CASHBACK);
  });
});

describe("cashbackUse", () => {
  it("adds up spend, caps cashback and says what's left", () => {
    const use = cashbackUse(
      [
        spend(12_000, "AMAZON"),
        spend(10_000, "FLIPKART"),
        spend(299, "ZOMATO"),
        spend(1_000, "RENT", { bucket: NO_CASHBACK }),
        spend(500, "Bill paid", { kind: "credit" }),
      ],
      sbi,
    );
    const online = use.buckets.find((b) => b.bucket.key === "online")!;
    expect(online.spent).toBe(22_299);
    expect(online.earned).toBe(1000);
    expect(online.full).toBe(true);
    expect(online.roomLeft).toBe(0);
    expect(online.spendForCap).toBe(20_000);
    const upi = use.buckets.find((b) => b.bucket.key === "upi")!;
    expect(upi).toMatchObject({ spent: 0, earned: 0, roomLeft: 2_00_000 });
    expect(use.none).toEqual({ spent: 1000, count: 1 });
  });

  it("rounds cashback down on each spend", () => {
    const use = cashbackUse([spend(238, "A"), spend(299, "B")], sbi);
    const online = use.buckets.find((b) => b.bucket.key === "online")!;
    expect(online.earned).toBe(11 + 14);
    expect(online.roomLeft).toBe(20_000 - 537);
  });
});

describe("months", () => {
  it("knows month ends and days left", () => {
    expect(monthRange("2026-12")).toEqual({
      first: "2026-12-01",
      last: "2026-12-31",
      next: "2027-01-01",
    });
    expect(monthRange("2027-02").last).toBe("2027-02-28");
    expect(daysLeft("2026-12-15", "2026-12")).toBe(17);
    expect(daysLeft("2026-12-31", "2026-12")).toBe(1);
  });
});

describe("readCashback", () => {
  it("drops anything that isn't a valid list", () => {
    expect(readCashback(null)).toBeNull();
    expect(readCashback([{ key: "x" }])).toBeNull();
    expect(readCashback(sbi)).toEqual(sbi);
    expect(
      readCashback([
        { ...sbi[2], key: "a" },
        { ...sbi[2], key: "b" },
      ]),
    ).toBeNull();
  });
});
