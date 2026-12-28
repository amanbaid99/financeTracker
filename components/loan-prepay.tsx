"use client";

import { useState } from "react";
import { Field } from "@/components/forms/field";
import { LoanRepayments } from "@/components/loan-repayments";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import { monthYear } from "@/lib/goal-summary";
import { loanState, prepayment } from "@/lib/loan";
import { loanInput, type Loan } from "@/lib/loans";

/**
 * "What if I prepay ₹X?": interest saved and how many EMIs sooner, keeping
 * the EMI the same. Worked out here, nothing is saved.
 */
export function LoanPrepay({ loan, today }: { loan: Loan; today: string }) {
  const [amount, setAmount] = useState<number | null>(null);
  const [paying, setPaying] = useState(false);
  const state = loanState(loanInput(loan), today);
  if (state.emi <= 0 || state.monthsLeft === null || state.balance <= 0)
    return null;
  const p = prepayment(state, amount ?? 0);
  const id = `prepay-${loan.id}`;
  return (
    <section
      aria-label="Prepayment check"
      className="space-y-2 rounded-2xl border border-border/60 p-3"
    >
      <Field label="If you prepay" htmlFor={id}>
        <MoneyInput id={id} value={amount} onChange={setAmount} />
      </Field>
      {p ? (
        <div aria-live="polite" className="space-y-1">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt>Interest saved</dt>
              <dd className="tabular font-semibold text-success">
                {formatINR(p.interestSaved)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>{p.clears ? "Closes the loan" : "Ends sooner by"}</dt>
              <dd className="tabular font-semibold">
                {p.monthsSooner} EMI{p.monthsSooner === 1 ? "" : "s"}
              </dd>
            </div>
          </dl>
          {p.endDate && state.endDate && (
            <p className="text-xs text-muted-foreground">
              Last EMI {monthYear(p.endDate)} instead of{" "}
              {monthYear(state.endDate)}. The EMI stays {formatINR(state.emi)}.
            </p>
          )}
          {/* Owner, 28 Dec 2026: paid it? Log it, it comes off what's left. */}
          {paying ? (
            <LoanRepayments
              key={amount}
              loan={loan}
              log={[]}
              today={today}
              amount={amount}
              prepay
              onSaved={() => {
                setPaying(false);
                setAmount(null);
              }}
            />
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-10 w-full"
              onClick={() => setPaying(true)}
            >
              Paid it? Log this prepayment
            </Button>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {formatINR(state.balance)} left, {state.monthsLeft} EMIs of{" "}
          {formatINR(state.emi)}. Type an amount to see what it saves.
        </p>
      )}
    </section>
  );
}
