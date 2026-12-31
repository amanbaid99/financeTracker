// Card statement emails become a bill on the card (owner, 26 Dec 2026: saved
// on their own, like card spends). Fixed patterns per bank, no AI: the
// total due, minimum due, due date and card ending come straight from the
// email text. Anything we can't read is skipped, never guessed.

import type { AlertEmail } from "./card-alerts";

export interface CardStatement {
  source_id: string;
  /** The card's last digits as the email shows them (SBI shows two). */
  ending: string;
  /** The statement month, yyyy-mm. */
  month: string;
  /** Total amount due, integer rupees (rounded). */
  amount: number;
  /** Minimum amount due, integer rupees, or null. */
  min_due: number | null;
  /** Payment due date, yyyy-mm-dd. */
  due_date: string;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const AMOUNT = "([\\d,]+(?:\\.\\d{1,2})?)";
// "Total amount due (₹) 57,354.00". The rupee sign is a picture, so the
// text between the label and the number varies: "()", "(₹)", "(Rs.)", or
// "([image: Rs.])" as Gmail's text version writes pictures. Anything short
// with no digits in it is allowed.
const LABELLED = (label: string) =>
  new RegExp(`${label}[^\\d]{0,40}?${AMOUNT}`, "i");

interface Pattern {
  bank: string;
  /** The sender's address must be one of these. */
  senders: string[];
  parse: (
    text: string,
    subject: string,
  ) => Omit<CardStatement, "source_id"> | null;
}

const rupees = (s: string) => Math.round(Number(s.replace(/,/g, "")));

/** "14-Jan-2027" to "2027-01-14". */
function dayMonYear(s: string): string | null {
  const m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s,]*(\d{4})$/);
  if (!m) return null;
  const mon = MONTHS.indexOf(m[2].toLowerCase());
  if (mon < 0) return null;
  return `${m[3]}-${String(mon + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

const PATTERNS: Pattern[] = [
  {
    // Subject "Your PhonePe SBI Card SELECT Monthly Statement -Dec 2026";
    // body "... your SBI Credit Card ending with XXXX XXXX XXXX XX48 ...
    // Total amount due () 57,354.00 Minimum amount due () 9,244.00 Payment
    // due date 14-Jan-2027".
    bank: "SBI Card",
    senders: ["statements@sbicard.com"],
    parse(text, subject) {
      const ending = text.match(/ending with [X\s]*(\d{2,4})\b/i)?.[1];
      const total = text.match(LABELLED("Total amount due"))?.[1];
      const min = text.match(LABELLED("Minimum amount due"))?.[1];
      const dueText = text.match(
        /Payment due date\s*:?\s*(\d{1,2}[-\s][A-Za-z]{3}[-\s,]*\d{4})/i,
      )?.[1];
      const period = subject.match(
        /Statement\s*-?\s*([A-Za-z]{3})[a-z]*\s+(\d{4})/i,
      );
      if (!ending || !total || !dueText || !period) return null;
      const due = dayMonYear(dueText.replace(/\s+/g, "-"));
      const mon = MONTHS.indexOf(period[1].toLowerCase());
      if (!due || mon < 0) return null;
      return {
        ending,
        month: `${period[2]}-${String(mon + 1).padStart(2, "0")}`,
        amount: rupees(total),
        min_due: min ? rupees(min) : null,
        due_date: due,
      };
    },
  },
  {
    // HSBC sends the statement only as a locked PDF (owner, 31 Dec 2026).
    // The Gmail script has it opened (/api/card_pdf) and sends its text as
    // the body. The summary reads "14 JAN 2027 7,160.20 01 DEC 2026 To 30
    // DEC 2026 132,036.34": due date, minimum due, the statement period and
    // the total due. The card shows as "51xx xxxx xxxx 6468".
    bank: "HSBC",
    senders: ["creditcardstatement@mail.hsbc.bank.in"],
    parse(text) {
      if (!/HSBC/i.test(text)) return null;
      const DATE = "(\\d{1,2} [A-Za-z]{3} \\d{4})";
      const m = text.match(
        new RegExp(`${DATE} ${AMOUNT} ${DATE} To ${DATE} ${AMOUNT}`, "i"),
      );
      const ending = text.match(/\b\d{2}xx x{4} x{4} (\d{4})\b/i)?.[1];
      if (!m || !ending) return null;
      const due = dayMonYear(m[1]);
      const end = dayMonYear(m[4]);
      if (!due || !end) return null;
      return {
        ending,
        month: end.slice(0, 7),
        amount: rupees(m[5]),
        min_due: rupees(m[2]),
        due_date: due,
      };
    },
  },
  {
    // HDFC sends a locked PDF too (owner, 31 Dec 2026), opened the same way.
    // Its text starts "TOTAL AMOUNT DUE C7,032.00 MINIMUM DUE C360.00 DUE
    // DATE 19 Jan, 2027" (C is the rupee sign), the card shows as
    // "652895XXXXXX2763" and the period as "01 Dec, 2026 - 30 Dec, 2026".
    // The same address sends loan statements: those are skipped.
    bank: "HDFC",
    senders: ["emailstatements.cards@hdfcbank.bank.in"],
    parse(text, subject) {
      if (!/credit card/i.test(subject) || /loan/i.test(subject)) return null;
      const DATE = "(\\d{1,2} [A-Za-z]{3},? \\d{4})";
      const total = text.match(LABELLED("TOTAL AMOUNT DUE"))?.[1];
      const min = text.match(LABELLED("MINIMUM DUE"))?.[1];
      const dueText = text.match(new RegExp(`DUE DATE\\s*${DATE}`, "i"))?.[1];
      const period = text.match(new RegExp(`${DATE}\\s*-\\s*${DATE}`));
      const ending = text.match(/\b\d{4,6}X{4,8}(\d{4})\b/i)?.[1];
      if (!total || !dueText || !period || !ending) return null;
      const due = dayMonYear(dueText.replace(",", ""));
      const end = dayMonYear(period[2].replace(",", ""));
      if (!due || !end) return null;
      return {
        ending,
        month: end.slice(0, 7),
        amount: rupees(total),
        min_due: min ? rupees(min) : null,
        due_date: due,
      };
    },
  },
];

/**
 * HTML to plain text, for an email that comes as HTML: pictures become
 * their alt text, tags and styles go, and common entities are decoded.
 */
function htmlText(body: string): string {
  if (!/<(?:td|table|div|body|br|p)\b/i.test(body)) return body;
  return body
    .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<img[^>]*\balt="([^"]*)"[^>]*>/gi, " $1 ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#8377;|&#x20b9;/gi, "₹");
}

/** Email text as one line: markdown stars, table bars and extra spaces gone. */
function flatten(body: string): string {
  return htmlText(body).replace(/[*|]/g, " ").replace(/\s+/g, " ").trim();
}

/** The address inside "Name <a@b.c>", lowercased. */
function address(from: string): string {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

/**
 * One statement email, or null when it isn't a statement we know, or there's
 * nothing to pay (a total of ₹0 or less).
 */
export function parseCardStatement(email: AlertEmail): CardStatement | null {
  const from = address(email.from);
  const text = flatten(email.body);
  for (const p of PATTERNS) {
    if (!p.senders.includes(from)) continue;
    const s = p.parse(text, email.subject ?? "");
    if (!s || !Number.isFinite(s.amount) || s.amount <= 0) return null;
    return { source_id: email.id, ...s };
  }
  return null;
}

/**
 * Banks whose statement is only in a locked PDF: the Gmail script has the
 * PDF opened (/api/card_pdf) and sends its text as the email body.
 */
export const PDF_STATEMENT_SENDERS = [
  "creditcardstatement@mail.hsbc.bank.in",
  "emailstatements.cards@hdfcbank.bank.in",
];

/** Statement senders the Gmail script searches for. Keep in step with PATTERNS. */
export const STATEMENT_SENDERS = PATTERNS.flatMap((p) => p.senders);
