import "server-only";

import { cache } from "react";
import { requireUser } from "./data";

/** Your note for the top of Status, or null. Null too until the column is on the hosted database. */
export const loadPlan = cache(async (): Promise<string | null> => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("settings")
    .select("plan_text")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return null;
  return data?.plan_text ?? null;
});
