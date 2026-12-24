import { amountsIn } from "@/lib/card-extract";
import { LOG_KINDS, type LogKind } from "@/lib/household";

// Quick add (owner, 24 Dec 2026): the owner types what happened ("ordered a
// mixer 3200, Mom bought groceries 1500") and AI turns it into draft logs.
// The owner approved sending this typed text to AI, for this feature only
// (DECISIONS). AI only reads the text: it never adds up or works out an
// amount, and every draft is checked here and by the owner before saving.

export const HOUSEHOLD_PROMPT = `You turn a short note about household money into a list of log entries.
Reply with JSON only: {"items": [{"kind": "...", "amount": 0, "type": "...", "note": "..."}]}.

kind is one of:
- "spent": the writer paid for something for the home.
- "mom_paid": Mom paid for something.
- "to_mom": the writer gave Mom money (cash, a transfer, paying her back).
- "deducted": the writer took an amount off Mom's monthly money.

Rules:
- amount is a whole number of rupees, copied from the note. Never add, multiply or work out an amount. If an item has no amount written, leave it out.
- type is for "spent" and "mom_paid" only: one of the types listed by the user, or a short new one (one or two words) if none fits. Use "" for "to_mom" and "deducted".
- note is a few words saying what it was, from the note. No names of people other than Mom.
- One item per thing paid for. Keep the order of the note.`;

export interface Draft {
  kind: LogKind;
  amount: number;
  type: string | null;
  note: string | null;
  /** The amount isn't written in the text: the owner should look again. */
  check: boolean;
}

/** Reads the model's reply. Anything odd is dropped, never guessed. */
export function parseDrafts(reply: string, text: string): Draft[] {
  let data: unknown;
  try {
    const start = reply.indexOf("{");
    const end = reply.lastIndexOf("}");
    data = JSON.parse(reply.slice(start, end + 1));
  } catch {
    return [];
  }
  const items = (data as { items?: unknown })?.items;
  if (!Array.isArray(items)) return [];
  const written = amountsIn(text);
  const out: Draft[] = [];
  for (const raw of items.slice(0, 20)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const kind = LOG_KINDS.find((k) => k === r.kind);
    const amount = Number(r.amount);
    if (!kind || !Number.isInteger(amount) || amount <= 0 || amount > 1e8)
      continue;
    const spend = kind === "spent" || kind === "mom_paid";
    const type =
      spend && typeof r.type === "string" && r.type.trim()
        ? r.type.trim().slice(0, 30)
        : null;
    const note =
      typeof r.note === "string" && r.note.trim()
        ? r.note.trim().slice(0, 200)
        : null;
    out.push({ kind, amount, type, note, check: !written.has(amount) });
  }
  return out;
}
