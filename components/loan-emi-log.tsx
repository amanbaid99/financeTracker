"use client";

import { useRun } from "@/components/bill-sheet";
import { Button } from "@/components/ui/button";
import { formatDate, formatINR } from "@/lib/format";
import { markEmiPaid } from "@/lib/loans-actions";
import { loanView, type Loan } from "@/lib/loans";

/**
 * A loan with an EMI: log this month's EMI in one tap (owner, 24 Dec 2026)
 * instead of typing the whole balance. What's owed goes down by the EMI's
 * share of the loan, the same as ticking it off in Due this month.
 */
export function LoanEmiLog({ loan, today }: { loan: Loan; today: string }) {
  const { pending, run, errorText } = useRun();
  const next = loanView(loan, today).next;
  if (!next || loan.cardId) return null;
  return (
    <section
      aria-label="EMI"
      className="space-y-2 rounded-2xl border border-border/60 p-3"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">
          <span className="tabular font-medium">{formatINR(next.amount)}</span>{" "}
          <span className="text-muted-foreground">
            EMI due {formatDate(next.date)}
          </span>
        </p>
        <Button
          type="button"
          size="sm"
          className="min-h-10 shrink-0"
          disabled={pending}
          onClick={() =>
            run(() => markEmiPaid({ loanId: loan.id, dueDate: next.date }))
          }
        >
          {pending ? "Saving…" : "Log EMI"}
        </Button>
      </div>
      {errorText}
    </section>
  );
}
