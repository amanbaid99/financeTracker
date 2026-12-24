import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { askScript } from "@/lib/sync-script";

// Sync on open: the app calls this when it opens or comes back to the front
// (components/auto-sync.tsx). It asks the Gmail script to check, unless any
// sync ran in the last 15 minutes (claim_sync decides, in the database).
// A route, not a server action, so the wait for Google never holds up saves.

export async function POST() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "Signed out" }, { status: 401 });

  const claim = await supabase.rpc("claim_sync", { p_force: false });
  if (claim.error || !claim.data) return Response.json({ skipped: true });

  const reply = await askScript(supabase, userId);
  if (reply.ok) revalidatePath("/cards", "layout");
  return Response.json(reply);
}

export const maxDuration = 60;
