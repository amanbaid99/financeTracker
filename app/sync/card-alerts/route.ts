import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { parseCardAlert, type CardAlert } from "@/lib/card-alerts";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";

// Called by the Gmail script in the owner's Google account with new card
// alert emails. The key in the Authorization header says whose they are.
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

  const alerts: CardAlert[] = [];
  const unread: string[] = [];
  for (const e of parsed.emails) {
    const a = parseCardAlert(e);
    if (a) alerts.push(a);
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
  return Response.json({
    ...(res.data as object),
    read: alerts.map((a) => a.source_id),
    unread,
  });
}
