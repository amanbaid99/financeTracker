import { formatINR } from "@/lib/format";

// What the phone shows when card spends or bank payments arrive from email.
// Pure: the sync route sends what this returns (lib/push.ts).

export type CardNote = {
  amount: number;
  kind: string;
  merchant: string | null;
  card: string;
};
export type BankNote = { amount: number; kind: string; party: string | null };

export type PushMessage = {
  title: string;
  body: string;
  /** Page opened when the notification is tapped. */
  url: string;
  /** Same tag replaces the older notification instead of stacking. */
  tag?: string;
};

/** More than this in one run and the phone gets one summary instead. */
export const MAX_SEPARATE = 3;

export function alertMessages(
  card: CardNote[],
  bank: BankNote[],
): PushMessage[] {
  const one: PushMessage[] = [
    ...card.map((c) => ({
      title:
        c.kind === "credit"
          ? `${formatINR(c.amount)} back on ${c.card}`
          : `${formatINR(c.amount)} on ${c.card}`,
      body:
        c.merchant?.trim() ||
        (c.kind === "credit" ? "Card refund" : "Card spend"),
      url: "/cards/spends",
    })),
    ...bank.map((b) => ({
      title:
        b.kind === "credit"
          ? `${formatINR(b.amount)} into your bank`
          : `${formatINR(b.amount)} out of your bank`,
      body: b.party?.trim() || "Bank account",
      url: "/cards",
    })),
  ];
  if (one.length <= MAX_SEPARATE) return one;

  const spent = card.filter((c) => c.kind !== "credit");
  const out = bank.filter((b) => b.kind !== "credit");
  const into = bank.filter((b) => b.kind === "credit");
  const sum = (xs: { amount: number }[]) =>
    xs.reduce((t, x) => t + x.amount, 0);
  const parts: string[] = [];
  if (spent.length)
    parts.push(
      `${formatINR(sum(spent))} on cards (${plural(spent.length, "spend")})`,
    );
  if (card.length > spent.length)
    parts.push(plural(card.length - spent.length, "card refund"));
  if (out.length) parts.push(`${formatINR(sum(out))} out of your bank`);
  if (into.length) parts.push(`${formatINR(sum(into))} into your bank`);
  return [
    {
      title: `${one.length} new from your emails`,
      body: `${parts.join(", ")}.`,
      url: card.length ? "/cards/spends" : "/cards",
      tag: "alerts",
    },
  ];
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
