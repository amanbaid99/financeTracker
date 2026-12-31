import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  parseBankAlert,
  parseBankBalance,
  type BankAlert,
  type BankBalance,
} from "@/lib/bank-alerts";
import {
  ALERT_SENDERS,
  parseCardAlert,
  type CardAlert,
} from "@/lib/card-alerts";
import {
  parseCardStatement,
  STATEMENT_SENDERS,
  type CardStatement,
  PDF_STATEMENT_SENDERS,
} from "@/lib/card-statements";
import { BANK_ALERT_SENDERS } from "@/lib/bank-alerts";
import { CAS_SENDERS } from "@/lib/gmail-script";
import { formatINR } from "@/lib/format";
import { alertMessages, type BankNote, type CardNote } from "@/lib/alert-push";
import { sendPush, type PushTarget } from "@/lib/push";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";

// Called by the Gmail script in the owner's Google account with new card
// and bank alert emails. The key in the Authorization header says whose they are.
// Emails are read here with fixed patterns; nothing goes to AI.

const bodySchema = z.object({
  emails: z
    .array(
      z.object({
        id: z.string().min(1).max(200),
        from: z.string().max(300),
        subject: z.string().max(500).default(""),
        date: z.string().max(60),
        body: z.string().transform((b) => b.slice(0, 20_000)),
      }),
    )
    .max(200),
});

export async function POST(request: Request) {
  const key = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!key || key.length < 32) {
    return Response.json({ error: "Missing key" }, { status: 401 });
  }
  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  const statements: CardStatement[] = [];
  const alerts: CardAlert[] = [];
  const bank: BankAlert[] = [];
  const balances: BankBalance[] = [];
  const unread: string[] = [];
  for (const e of parsed.emails) {
    // A card statement becomes a bill (owner, 26 Dec 2026).
    const st = parseCardStatement(e);
    if (st) {
      statements.push(st);
      continue;
    }
    const a = parseCardAlert(e);
    const b = a ? null : parseBankAlert(e);
    const d = a || b ? null : parseBankBalance(e);
    if (a) alerts.push(a);
    else if (b) bank.push(b);
    else if (d) balances.push(d);
    else unread.push(e.id);
  }

  const { url, key: publishable } = supabaseEnv();
  const supabase = createClient<Database>(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const res = await supabase.rpc("ingest_card_alerts", {
    p_key: key,
    p_alerts:
      alerts as unknown as Database["public"]["Functions"]["ingest_card_alerts"]["Args"]["p_alerts"],
  });
  if (res.error) {
    const bad = res.error.code === "28000";
    return Response.json(
      { error: bad ? "Wrong key" : "Couldn't save" },
      { status: bad ? 401 : 500 },
    );
  }
  // Money in and out of the bank, saved the same way (same key).
  let bankAdded = 0;
  if (bank.length > 0) {
    const b = await supabase.rpc("ingest_bank_alerts", {
      p_key: key,
      p_alerts:
        bank as unknown as Database["public"]["Functions"]["ingest_bank_alerts"]["Args"]["p_alerts"],
    });
    if (b.error)
      return Response.json({ error: "Couldn't save" }, { status: 500 });
    bankAdded = (b.data as { added: number }).added;
  }
  // The daily balance email: only the newest one counts, and only if it's
  // newer than the balance already saved (the database checks).
  const latest = balances.sort((x, y) => y.at.localeCompare(x.at))[0];
  let balancesRead = balances;
  if (latest) {
    const d = await supabase.rpc("ingest_bank_balance", {
      p_key: key,
      p_balance:
        latest as unknown as Database["public"]["Functions"]["ingest_bank_balance"]["Args"]["p_balance"],
    });
    // Not fatal: card spends and payments are already saved. Leave the
    // balance emails unread so the next run tries again.
    if (d.error) {
      unread.push(...balances.map((x) => x.source_id));
      balancesRead = [];
    }
  }
  // Statements: a bill on the card, once per card and month, with a phone
  // notification for each new one. Not fatal: left unread to try again.
  let billsRead: string[] = [];
  let billsAdded = 0;
  if (statements.length > 0) {
    const st = await supabase.rpc("ingest_card_statements", {
      p_key: key,
      p_statements:
        statements as unknown as Database["public"]["Functions"]["ingest_card_statements"]["Args"]["p_statements"],
    });
    if (st.error) unread.push(...statements.map((x) => x.source_id));
    else {
      billsRead = statements.map((x) => x.source_id);
      const d = st.data as {
        added: number;
        bills: { card: string; amount: number; due_date: string }[];
        subscriptions: PushTarget[];
      };
      billsAdded = d.added;
      if (d.bills.length > 0 && d.subscriptions.length > 0) {
        const { gone } = await sendPush(
          d.subscriptions,
          d.bills.map((b) => ({
            title: `${b.card} bill: ${formatINR(b.amount)}`,
            body: `Due ${new Date(`${b.due_date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}. Added from the statement email.`,
            url: "/cards",
          })),
        );
        if (gone.length > 0)
          await supabase.rpc("forget_push_endpoints", {
            p_key: key,
            p_endpoints: gone,
          });
      }
    }
  }
  // A phone notification for each new spend and payment (only new ones: the
  // database marks them, so a repeat run sends nothing). Never fails the sync.
  const sentIds = [...alerts, ...bank].map((a) => a.source_id);
  if (sentIds.length > 0) {
    const n = await supabase.rpc("alert_notifications", {
      p_key: key,
      p_source_ids: sentIds,
    });
    if (!n.error) {
      const d = n.data as {
        subscriptions: PushTarget[];
        card: CardNote[];
        bank: BankNote[];
      };
      const { gone } = await sendPush(
        d.subscriptions,
        alertMessages(d.card, d.bank),
      );
      if (gone.length > 0)
        await supabase.rpc("forget_push_endpoints", {
          p_key: key,
          p_endpoints: gone,
        });
    }
  }
  return Response.json({
    ...(res.data as object),
    bankAdded,
    billsAdded,
    read: [
      ...[...alerts, ...bank, ...balancesRead].map((a) => a.source_id),
      ...billsRead,
    ],
    unread,
  });
}

/**
 * The Gmail script asks which senders to look for each time it runs (owner,
 * 26 Dec 2026: no copy-paste for a new bank or statement). Only a list of
 * bank email addresses, nothing personal.
 */
export async function GET() {
  return Response.json({
    senders: [...ALERT_SENDERS, ...BANK_ALERT_SENDERS, ...STATEMENT_SENDERS],
    casSenders: CAS_SENDERS,
    pdfSenders: PDF_STATEMENT_SENDERS,
  });
}
