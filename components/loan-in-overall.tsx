"use client";

import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Checkbox } from "@/components/ui/input";
import type { Loan } from "@/lib/loans";
import { setLoanInOverall } from "@/lib/loan-management-actions";

/**
 * A loan with no EMI: count it in Overall on Status, or leave it out
 * (owner, 26 Dec 2026). On by default.
 */
export function LoanInOverall({ loan }: { loan: Loan }) {
  const [on, setOn] = useState(loan.inOverall !== false);
  const { pending, run, errorText } = useRun();
  return (
    <div className="space-y-1">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm">
        <Checkbox
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setOn(next);
            run(async () => {
              const res = await setLoanInOverall({ id: loan.id, on: next });
              if (!res.ok) setOn(!next);
              return res;
            });
          }}
        />
        <span>
          Count in Overall on Status
          <span className="block text-xs text-muted-foreground">
            {on
              ? "What's left comes off the big number."
              : "Left out of the big number, and off Status. Still under What you owe on Goals."}
          </span>
        </span>
      </label>
      {errorText}
    </div>
  );
}
