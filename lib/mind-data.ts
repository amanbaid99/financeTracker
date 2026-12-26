import "server-only";

import { loadBudgetSheet } from "./budget-ratio-data";
import { loadBudget, requireUser } from "./data";
import { todayIST } from "./dates";
import { isWantCategory, type MindItem } from "./mind";
import { emisAsLines, readSimpleBudget, settle } from "./simple-budget";

/** Your notes, wants and worries. If they can't load, the lists stay empty. */
export async function loadMind(): Promise<MindItem[]> {
  const { supabase, user } = await requireUser();
  const cols =
    "id, text, kind, price, fix, status, created_at, category, worth, done_at";
  const full = await supabase
    .from("mind_items")
    .select(`${cols}, really, paid_from`)
    .eq("user_id", user.id);
  // Until the wishlist plan migration reaches the hosted database.
  const rows: {
    id: string;
    text: string;
    kind: string;
    price: number | null;
    fix: string | null;
    status: string;
    created_at: string;
    category: string;
    worth: boolean | null;
    done_at: string | null;
    really?: boolean;
    paid_from?: string | null;
  }[] = full.error
    ? ((await supabase.from("mind_items").select(cols).eq("user_id", user.id))
        .data ?? [])
    : (full.data ?? []);
  return rows.map((r) => ({
    id: r.id,
    text: r.text,
    kind: r.kind === "worry" ? "worry" : "want",
    price: r.price,
    fix: r.fix,
    status:
      r.status === "goal" || r.status === "handled" || r.status === "skipped"
        ? r.status
        : "open",
    createdAt: r.created_at,
    addedOn: todayIST(new Date(r.created_at)),
    category: isWantCategory(r.category) ? r.category : "other",
    worth: r.worth,
    doneOn: r.done_at ? todayIST(new Date(r.done_at)) : null,
    really: !!r.really,
    paidFrom:
      r.paid_from === "month" || r.paid_from === "pot" ? r.paid_from : null,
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
