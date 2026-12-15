// Reads card spend alert emails from the banks the owner uses. Fixed
// patterns per bank, no AI: the amount and card ending come straight from the
// email text. Anything we can't read is skipped, never guessed.

export interface AlertEmail {
  /** Gmail message id, used to skip repeats. */
  id: string;
  from: string;
  subject: string;
  /** When the email arrived (ISO 8601). */
  date: string;
  body: string;
}

export interface CardAlert {
  source_id: string;
  last4: string;
  /** Integer rupees, rounded. */
  amount: number;
  kind: "spend" | "credit";
  merchant: string | null;
  happened_at: string;
  /** The email says the card was paid "via UPI" (SBI's RuPay card). */
  via_upi: boolean;
}

interface Pattern {
  bank: string;
  /** The sender's address must end with one of these. */
  senders: string[];
  re: RegExp;
  /** Group numbers for amount, card ending and merchant. */
  amount: number;
  last4: number;
  merchant: number;
}

const AMOUNT = "([\\d,]+(?:\\.\\d{1,2})?)";

const PATTERNS: Pattern[] = [
  {
    // "Rs.270.00 spent on your SBI Credit Card ending 6348 at SWIGGY on 03/12/26"
    // UPI spends on the RuPay card read a little differently:
    // "Rs.388.00 spent on your SBI Credit Card ending with 6348 at
    // THESOUTHSTATION on 13-12-26 via UPI (Ref No. 883486891053)"
    bank: "SBI Card",
    senders: ["@sbicard.com"],
    re: new RegExp(
      `Rs\\.?\\s*${AMOUNT}\\s+spent on your SBI Credit Card ending (?:with )?(\\d{4}) at (.+?) on \\d{2}[/-]\\d{2}[/-]\\d{2}`,
      "i",
    ),
    amount: 1,
    last4: 2,
    merchant: 3,
  },
  {
    // "Rs. 6034.00 has been debited from your HDFC Bank Credit Card ending 2763
    // towards SwiggyLimited on 02 Dec, 2026 at 22:49:11"
    bank: "HDFC Bank",
    senders: ["@hdfcbank.bank.in", "@hdfcbank.net", "@hdfcbank.com"],
    re: new RegExp(
      `Rs\\.?\\s*${AMOUNT}\\s+has been debited from your HDFC Bank Credit Card ending (\\d{4}) towards (.+?) on \\d{1,2} \\w{3},? \\d{4}`,
      "i",
    ),
    amount: 1,
    last4: 2,
    merchant: 3,
  },
  {
    // "your HSBC Credit Card xx6468 was used for a transaction of INR 2000.00
    // at AMAZON PAY INDIA PRIVA on 02/12/26"
    bank: "HSBC",
    senders: ["@hsbc.bank.in", "@hsbc.co.in"],
    re: new RegExp(
      `HSBC Credit Card xx(\\d{4}) was used for a transaction of INR\\s*${AMOUNT} at (.+?) on \\d{2}/\\d{2}/\\d{2}`,
      "i",
    ),
    amount: 2,
    last4: 1,
    merchant: 3,
  },
  {
    // "Your ICICI Bank Credit Card XX3000 has been used for a transaction of
    // INR 100.00 on Dec 04, 2026 at 11:43:11. Info: AMAZON INDIA CYBS SI. The
    // Available Credit Limit"
    bank: "ICICI Bank",
    senders: ["@icici.bank.in", "@icicibank.com"],
    re: new RegExp(
      `ICICI Bank Credit Card XX(\\d{4}) has been used for a transaction of INR\\s*${AMOUNT} on \\w{3} \\d{1,2}, \\d{4} at [\\d:]+\\. Info: (.+?)\\. The Available`,
      "i",
    ),
    amount: 2,
    last4: 1,
    merchant: 3,
  },
];

/** Email text as one line: markdown stars, table bars and extra spaces gone. */
function flatten(body: string): string {
  return body.replace(/[*|]/g, " ").replace(/\s+/g, " ").trim();
}

/** The address inside "Name <a@b.c>", lowercased. */
function address(from: string): string {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

/** One alert email, or null when it isn't a spend alert we know. */
export function parseCardAlert(email: AlertEmail): CardAlert | null {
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
    const merchant = m[p.merchant].trim().slice(0, 80) || null;
    // "... on 13-12-26 via UPI (Ref No. ...)": the words right after the match.
    const after = text.slice(
      (m.index ?? 0) + m[0].length,
      (m.index ?? 0) + m[0].length + 12,
    );
    return {
      source_id: email.id,
      last4: m[p.last4],
      amount,
      kind: "spend",
      merchant,
      happened_at: at.toISOString(),
      via_upi: /^\s*via UPI\b/i.test(after),
    };
  }
  return null;
}

/** Senders the Gmail script searches for. Keep in step with PATTERNS. */
export const ALERT_SENDERS = [
  "onlinesbicard@sbicard.com",
  "alerts@hdfcbank.bank.in",
  "alerts@hdfcbank.net",
  "hsbc@hsbc.bank.in",
  "credit_cards@icici.bank.in",
];

export interface EmailSpend {
  id: string;
  amount: number;
  kind: "spend" | "credit";
  merchant: string | null;
  at: string;
}

/** A spend for the cashback page: EmailSpend plus how it was paid. */
export interface CashbackSpend extends EmailSpend {
  viaUpi: boolean;
  /** The bucket you moved it to, or null to sort it by the card's rules. */
  bucket: string | null;
}

/**
 * The outstanding to show: what you typed plus spends (minus credits) that
 * came in by email after you typed it. Spends before that are already in the
 * typed amount. Never below 0.
 */
export function liveOutstanding(
  typed: number,
  typedAt: string | null,
  spends: EmailSpend[],
): { amount: number; since: EmailSpend[] } {
  const since = typedAt
    ? spends
        .filter((s) => Date.parse(s.at) > Date.parse(typedAt))
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    : [];
  const change = since.reduce(
    (t, s) => t + (s.kind === "credit" ? -s.amount : s.amount),
    0,
  );
  return { amount: Math.max(0, typed + change), since };
}

// Words a bank's merchant name is often cut off in: "PRIVA", "LIMITED", "PVT".
const TAIL = ["private", "limited", "pvt", "ltd", "llp"];

/**
 * A bank's merchant name made readable: "AMAZON PAY INDIA PRIVA" -> "Amazon Pay India",
 * "PYU MYNTRA DESIGNS PRI" -> "Myntra Designs", "ADITYA BIRLA FASHION A" -> "Aditya Birla Fashion".
 * Drops a payment gateway prefix, company endings (whole or cut off) and a cut-off last letter.
 */
export function merchantLabel(raw: string | null): string {
  let words = (raw ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length > 1 && /^(pyu|payu|raz|rzp)\*?$/i.test(words[0]))
    words = words.slice(1);
  while (words.length > 1) {
    const last = words[words.length - 1].toLowerCase().replace(/[.,]/g, "");
    const cut =
      last.length === 1 ||
      TAIL.some((t) => last.length >= 2 && t.startsWith(last));
    if (!cut) break;
    words = words.slice(0, -1);
  }
  if (words.length === 0) return "Card spend";
  return words
    .map((w) => (/[a-z]/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(" ");
}
