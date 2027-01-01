// The monthly backup: every table of the owner's data as a CSV, all in one
// .zip. Pure functions; the route in app/(app)/settings/backup reads the rows.

import { addMonths } from "./dates";

/** The tables in a backup, in the order they appear in the zip. */
export const BACKUP_TABLES = [
  "goals",
  "goal_allocations",
  "goal_bills",
  "holdings",
  "loans",
  "loan_payments",
  "credit_cards",
  "card_bills",
  "card_milestones",
  "card_transactions",
  "merchant_categories",
  "runway_items",
  "self_loan_entries",
  "split_people",
  "split_entries",
  "budget_ratio_plans",
  "budget_ideas",
  "mind_items",
  "household_entries",
  "expenses",
  "income_streams",
  "net_worth_history",
  "settings",
  "profiles",
] as const;

/** Friendlier file names where the table name isn't obvious. */
const FILE_NAMES: Partial<Record<(typeof BACKUP_TABLES)[number], string>> = {
  runway_items: "debit-and-credit",
  budget_ratio_plans: "budget",
  mind_items: "on-my-mind",
  household_entries: "household",
};

export const backupFileName = (table: (typeof BACKUP_TABLES)[number]) =>
  `${FILE_NAMES[table] ?? table.replace(/_/g, "-")}.csv`;

function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "object" ? JSON.stringify(value) : String(value);
  // A spreadsheet would run text starting with = + @ as a formula.
  if (typeof value === "string" && /^[=+@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows as CSV with a header row; columns are every key seen, in order. */
export function toCsv(rows: Record<string, unknown>[]): string {
  const columns: string[] = [];
  for (const row of rows)
    for (const key of Object.keys(row))
      if (!columns.includes(key)) columns.push(key);
  if (columns.length === 0) return "";
  const lines = [columns.map(cell).join(",")];
  for (const row of rows)
    lines.push(columns.map((c) => cell(row[c])).join(","));
  // The BOM makes Excel read ₹ and other non-ASCII text correctly.
  return `﻿${lines.join("\r\n")}\r\n`;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * A plain .zip (stored, not compressed) of text files. `date` (yyyy-mm-dd)
 * is the files' modified date.
 */
export function zipFiles(
  files: { name: string; text: string }[],
  date: string,
): Uint8Array<ArrayBuffer> {
  const [y, m, d] = date.split("-").map(Number);
  const dosDate = ((y - 1980) << 9) | (m << 5) | d;
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = enc.encode(f.text);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, 0, true); // time
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    const head = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x02014b50, true);
    head.setUint16(4, 20, true);
    head.setUint16(6, 20, true);
    head.setUint16(8, 0x0800, true);
    head.setUint16(10, 0, true);
    head.setUint16(12, 0, true);
    head.setUint16(14, dosDate, true);
    head.setUint32(16, crc, true);
    head.setUint32(20, data.length, true);
    head.setUint32(24, data.length, true);
    head.setUint16(28, name.length, true);
    head.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    central.push(new Uint8Array(head.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** A backup is due with none yet, or a month after the last one. */
export function backupDue(lastOn: string | null, today: string): boolean {
  return !lastOn || addMonths(lastOn, 1) <= today;
}
