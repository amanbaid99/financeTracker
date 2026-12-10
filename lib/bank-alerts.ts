// Reads the owner's bank alert emails (money out and money in) with fixed
// patterns, no AI, like card spends in lib/card-alerts.ts. Anything we can't
// read (AutoPay reminders, notices) is skipped, never guessed.

import type { AlertEmail } from "./card-alerts";

export interface BankAlert {
  source_id: string;
  /** Integer rupees, rounded. */
  amount: number;
  kind: "debit" | "credit";
  /** Who it went to or came from, as the bank wrote it. */
  party: string | null;
  account_last4: string | null;
  happened_at: string;
}

interface Pattern {
  senders: string[];
  kind: BankAlert["kind"];
  re: RegExp;
  /** Group numbers for amount, account ending and party. */
  amount: number;
  last4: number;
  party: number;
}

const AMOUNT = "([\\d,]+(?:\\.\\d{1,2})?)";

const PATTERNS: Pattern[] = [
  {
    // "Rs.102.00 has been successfully debited from your Kotak Bank Account
    // ending 2077 on 10-12-26 to MOHMMAD AAKIB under UPI Reference Number"
    senders: ["@kotak.bank.in", "@kotak.com"],
    kind: "debit",
    re: new RegExp(
      `Rs\\.?\\s*${AMOUNT} has been successfully debited from your Kotak Bank Account ending (\\d{4}) on \\S+ to (.+?) under`,
      "i",
    ),
    amount: 1,
    last4: 2,
    party: 3,
  },
  {
    // "Rs. 189736.54 has been credited to your Kotak Bank a/c XX2077 on
    // 08-DEC-2026 08:05:11 via NEFT transaction from DSP MUTUAL FUND
    // REDEMPTION AC. Your Unique Transaction Reference Number"
    senders: ["@kotak.bank.in", "@kotak.com"],
    kind: "credit",
    re: new RegExp(
      `Rs\\.?\\s*${AMOUNT} has been credited to your Kotak Bank a/c X*(\\d{4}) on .+? from (.+?)\\. Your`,
      "i",
    ),
    amount: 1,
    last4: 2,
    party: 3,
  },
];

/** Senders the Gmail script also searches for. Keep in step with PATTERNS. */
export const BANK_ALERT_SENDERS = ["bankalerts@kotak.bank.in"];

const flatten = (body: string) =>
  body.replace(/[*|]/g, " ").replace(/\s+/g, " ").trim();

function address(from: string): string {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

/** One bank alert email, or null when it isn't money in or out we know. */
export function parseBankAlert(email: AlertEmail): BankAlert | null {
  const from = address(email.from);
  const text = flatten(email.body);
  const at = new Date(email.date);
  if (Number.isNaN(at.getTime())) return null;
  for (const p of PATTERNS) {
    if (!p.senders.some((s) => from.endsWith(s))) continue;
    const m = text.match(p.re);
    if (!m) continue;
    const amount = Math.round(Number(m[p.amount].replace(/,/g, "")));
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return {
      source_id: email.id,
      amount,
      kind: p.kind,
      party: m[p.party].trim().slice(0, 80) || null,
      account_last4: m[p.last4],
      happened_at: at.toISOString(),
    };
  }
  return null;
}

export interface BankMove {
  id: string;
  amount: number;
  kind: BankAlert["kind"];
  party: string | null;
  at: string;
}

/**
 * When the typed balance was true: the moment it was saved, or for a
 * balance typed before that was recorded, the end of the day it was typed
 * (IST).
 */
export function bankCutoff(
  at: string | null,
  on: string | null,
): string | null {
  if (at) return new Date(at).toISOString();
  if (!on) return null;
  return new Date(`${on}T23:59:59.999+05:30`).toISOString();
}

/**
 * The bank balance now: the typed one, minus money out and plus money in
 * from alerts after the cutoff. Also returns those moves, newest first.
 */
export function bankNow(
  typed: number | null,
  cutoff: string | null,
  moves: BankMove[],
): { balance: number | null; since: BankMove[]; out: number; in: number } {
  if (typed === null) return { balance: null, since: [], out: 0, in: 0 };
  const since = moves
    .filter((m) => !cutoff || m.at > cutoff)
    .sort((a, b) => b.at.localeCompare(a.at));
  const out = since
    .filter((m) => m.kind === "debit")
    .reduce((s, m) => s + m.amount, 0);
  const inn = since
    .filter((m) => m.kind === "credit")
    .reduce((s, m) => s + m.amount, 0);
  return { balance: typed - out + inn, since, out, in: inn };
}
