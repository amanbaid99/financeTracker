import "server-only";

import { loadBudgetSheet } from "./budget-ratio-data";
import { loadBudget, requireUser } from "./data";
import { todayIST } from "./dates";
import type { MindItem } from "./mind";
import { emisAsLines, readSimpleBudget, settle } from "./simple-budget";

/** Your notes, wants and worries. If they can't load, the lists stay empty. */
export async function loadMind(): Promise<MindItem[]> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("mind_items")
    .select("id, text, kind, price, fix, status, created_at")
    .eq("user_id", user.id);
  return (data ?? []).map((r) => ({
    id: r.id,
    text: r.text,
    kind: r.kind === "worry" ? "worry" : "want",
    price: r.price,
    fix: r.fix,
    status: r.status === "goal" || r.status === "handled" ? r.status : "open",
    createdAt: r.created_at,
    addedOn: todayIST(new Date(r.created_at)),
  }));
}

/** Personal a month from the saved budget, the same number Budget shows. */
export async function loadPersonal(): Promise<number> {
  try {
    const { loanEmis, recordIncome } = await loadBudget();
    const sheet = await loadBudgetSheet(recordIncome, loanEmis);
    return (
      settle(emisAsLines(readSimpleBudget(sheet.plan), loanEmis)).personal ?? 0
    );
  } catch {
    return 0;
  }
}
