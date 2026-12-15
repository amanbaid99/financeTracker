// Cashback this month (owner, 15 Dec 2026): how much of each cashback cap a
// card has used in the calendar month (IST), so the owner knows whether to
// keep using it or switch cards. Pure functions; callers pass the month in.
//
// A card has buckets, each with a rate and a monthly cap on cashback. A spend
// goes to the bucket you moved it to; otherwise to the UPI bucket if the
// email said "via UPI", else the first bucket whose words match the merchant,
// else the "everything else" bucket. Refunds and bill payments don't count.

import { z } from "zod";
import type { CashbackSpend } from "./card-alerts";
import { addMonths } from "./dates";

/** A spend moved here earns nothing (rent, fuel, wallets). */
export const NO_CASHBACK = "none";

export const MATCH_LABELS = {
  rest: "Everything else",
  merchants: "These merchants",
  upi: "UPI spends",
} as const;

export const cashbackBucketSchema = z.object({
  key: z
    .string()
    .regex(/^[a-z0-9_-]{1,40}$/)
    .refine((k) => k !== NO_CASHBACK),
  label: z.string().trim().min(1, "Add a name").max(40),
  /** Basis points: 500 is 5%. */
  rateBps: z.number().int().min(1).max(10000),
  /** Most cashback a month, in rupees. */
  cap: z.number().int().min(1).max(1_000_000),
  match: z.enum(["rest", "merchants", "upi"]),
  /** Bits of merchant names, for "merchants" buckets: "swiggy", "amazon". */
  words: z.array(z.string().trim().min(2).max(40)).max(40),
});
export type CashbackBucket = z.infer<typeof cashbackBucketSchema>;

export const cashbackSchema = z
  .array(cashbackBucketSchema)
  .min(1)
  .max(8)
  .refine((b) => new Set(b.map((x) => x.key)).size === b.length, {
    message: "Two buckets have the same key",
  })
  .refine((b) => b.filter((x) => x.match === "rest").length <= 1, {
    message: "Only one bucket can be Everything else",
  })
  .refine((b) => b.filter((x) => x.match === "upi").length <= 1, {
    message: "Only one bucket can be UPI spends",
  });

/** The saved buckets, or null when missing or not readable. */
export function readCashback(raw: unknown): CashbackBucket[] | null {
  const r = cashbackSchema.safeParse(raw);
  return r.success ? r.data : null;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The bucket key a spend counts in, or NO_CASHBACK. */
export function bucketFor(
  spend: Pick<CashbackSpend, "merchant" | "viaUpi" | "bucket">,
  buckets: CashbackBucket[],
): string {
  if (spend.bucket === NO_CASHBACK) return NO_CASHBACK;
  if (spend.bucket && buckets.some((b) => b.key === spend.bucket))
    return spend.bucket;
  if (spend.viaUpi) {
    const upi = buckets.find((b) => b.match === "upi");
    if (upi) return upi.key;
  }
  const name = norm(spend.merchant ?? "");
  if (name) {
    const hit = buckets.find(
      (b) =>
        b.match === "merchants" &&
        b.words.some((w) => norm(w) && name.includes(norm(w))),
    );
    if (hit) return hit.key;
  }
  return buckets.find((b) => b.match === "rest")?.key ?? NO_CASHBACK;
}

export interface BucketUse {
  bucket: CashbackBucket;
  spent: number;
  count: number;
  /** Cashback so far, capped. */
  earned: number;
  /** Spend that earns the full cap. */
  spendForCap: number;
  /** More spend that still earns cashback here. */
  roomLeft: number;
  full: boolean;
}

/** Cashback on one spend, rounded down to the rupee. */
const cashbackOn = (amount: number, rateBps: number) =>
  Math.floor((amount * rateBps) / 10000);

/** Each bucket's spend and cashback for the spends given (one month's). */
export function cashbackUse(
  spends: CashbackSpend[],
  buckets: CashbackBucket[],
): { buckets: BucketUse[]; none: { spent: number; count: number } } {
  const sums = new Map<string, { spent: number; raw: number; count: number }>();
  for (const s of spends) {
    if (s.kind !== "spend") continue;
    const key = bucketFor(s, buckets);
    const b = buckets.find((x) => x.key === key);
    const t = sums.get(key) ?? { spent: 0, raw: 0, count: 0 };
    t.spent += s.amount;
    t.raw += b ? cashbackOn(s.amount, b.rateBps) : 0;
    t.count += 1;
    sums.set(key, t);
  }
  return {
    buckets: buckets.map((bucket) => {
      const t = sums.get(bucket.key) ?? { spent: 0, raw: 0, count: 0 };
      const earned = Math.min(bucket.cap, t.raw);
      const spendForCap = Math.ceil((bucket.cap * 10000) / bucket.rateBps);
      return {
        bucket,
        spent: t.spent,
        count: t.count,
        earned,
        spendForCap,
        // Rounding per spend can leave a few rupees; the cap is what matters.
        roomLeft: earned >= bucket.cap ? 0 : Math.max(0, spendForCap - t.spent),
        full: earned >= bucket.cap,
      };
    }),
    none: {
      spent: sums.get(NO_CASHBACK)?.spent ?? 0,
      count: sums.get(NO_CASHBACK)?.count ?? 0,
    },
  };
}

/** "2026-12" for "2026-12-15". */
export const monthOf = (day: string) => day.slice(0, 7);

/** First and last day of a month ("2026-12"), plus the next month's first. */
export function monthRange(month: string): {
  first: string;
  last: string;
  next: string;
} {
  const first = `${month}-01`;
  const next = addMonths(first, 1);
  const last = new Date(Date.parse(next + "T00:00:00Z") - 86_400_000)
    .toISOString()
    .slice(0, 10);
  return { first, last, next };
}

/** Days left in the month, today included. */
export function daysLeft(today: string, month: string): number {
  const { last } = monthRange(month);
  return Math.max(
    0,
    Math.round(
      (Date.parse(last + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) /
        86_400_000,
    ) + 1,
  );
}

/**
 * Starting buckets for the owner's cards, from the bank's terms (owner,
 * 15 Dec 2026). Only a prefill: nothing is saved until you press Save.
 */
export function cashbackPreset(label: string): CashbackBucket[] {
  const l = label.toLowerCase();
  if (l.includes("millennia")) {
    return [
      {
        key: "partners",
        label: "Partner brands",
        rateBps: 500,
        cap: 1000,
        match: "merchants",
        words: [
          "amazon",
          "flipkart",
          "myntra",
          "tatacliq",
          "swiggy",
          "zomato",
          "uber",
          "bookmyshow",
          "sonyliv",
          "cult",
        ],
      },
      {
        key: "other",
        label: "Other spends",
        rateBps: 100,
        cap: 1000,
        match: "rest",
        words: [],
      },
    ];
  }
  if (l.includes("sbi") || l.includes("phonepe")) {
    return [
      {
        key: "bills",
        label: "Bills via PhonePe",
        rateBps: 1000,
        cap: 1500,
        match: "merchants",
        words: ["phonepe"],
      },
      {
        key: "upi",
        label: "UPI",
        rateBps: 100,
        cap: 2000,
        match: "upi",
        words: [],
      },
      {
        key: "online",
        label: "Online",
        rateBps: 500,
        cap: 1000,
        match: "rest",
        words: [],
      },
    ];
  }
  return [
    {
      key: "other",
      label: "All spends",
      rateBps: 100,
      cap: 1000,
      match: "rest",
      words: [],
    },
  ];
}

/** The owner's two cards with cashback caps get the cashback page. */
export const hasCashbackPage = (label: string) =>
  /millennia|sbi|phonepe/i.test(label);
