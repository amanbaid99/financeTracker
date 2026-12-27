"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { nth } from "@/components/card-face";
import { LoanDetailsForm } from "@/components/loan-details-form";
import { LoanEmiLog } from "@/components/loan-emi-log";
import { LoanInOverall } from "@/components/loan-in-overall";
import { LoanPrepay } from "@/components/loan-prepay";
import { LoanRepayments } from "@/components/loan-repayments";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { Repayment } from "@/lib/data";
import { formatINR } from "@/lib/format";
import { monthYear } from "@/lib/goal-summary";
import { closePlan } from "@/lib/loan-close";
import { manageLoan } from "@/lib/loan-management-actions";
import { loanView, repaidBar, type Loan } from "@/lib/loans";
import { confirmLoanBalance } from "@/lib/updates-actions";

type View = "main" | "owe" | "edit" | "close" | "delete";

/**
 * A loan's sheet (owner, 26 Dec 2026: one loan, one sheet). On top: what's
 * left, how much is repaid, the EMI or none, and what it takes to close it
 * by its date. Then the one thing you do often: mark the EMI paid, or log a
 * payment. Everything else is in Edit loan.
 */
export function LoanManagement({
  loan,
  today,
  log = [],
  closed = false,
  children,
  buttonLabel,
}: {
  loan: Loan;
  today: string;
  log?: Repayment[];
  closed?: boolean;
  children?: React.ReactNode;
  /** Text for the small button when there are no children (default Manage loan). */
  buttonLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("main");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const show = () => {
    setOpen(true);
    setView("main");
    setError("");
  };
  const hasEmi = !!loan.emi && loan.emi > 0;
  const v = loanView(loan, today);
  const left = Math.max(0, v.state.balance);
  const bar = repaidBar(v, log);
  const plan = closed ? null : closePlan(v.state, loan.closeBy, today);

  return (
    <>
      {children ? (
        <button
          type="button"
          className="press flex w-full items-center gap-3 py-3 text-left"
          onClick={show}
          aria-label={`Manage ${loan.name}`}
        >
          {children}
        </button>
      ) : (
        <Button
          variant={buttonLabel ? "outline" : "ghost"}
          size="sm"
          className="min-h-10 shrink-0 text-primary"
          onClick={show}
          aria-label={
            buttonLabel
              ? `${buttonLabel} a payment to ${loan.name}`
              : `Manage ${loan.name}`
          }
        >
          {buttonLabel ?? "Manage loan"}
        </Button>
      )}

      {open && (
        <Sheet
          title={loan.name}
          onClose={() => {
            if (!pending) setOpen(false);
          }}
        >
          <div className="space-y-4">
            {view === "main" && (
              <>
                <section
                  aria-label={`${loan.name} summary`}
                  className="space-y-2 rounded-2xl bg-muted/60 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="tabular text-2xl font-semibold tracking-tight">
                      {formatINR(left)}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        {closed ? "closed" : "left"}
                      </span>
                    </p>
                    {!closed && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-10 shrink-0"
                        onClick={() => setView("owe")}
                      >
                        Change
                      </Button>
                    )}
                  </div>
                  {bar && (
                    <>
                      <Progress
                        className="h-1.5"
                        value={(bar.repaid / bar.of) * 100}
                        tone="neutral"
                        label={`${loan.name} repaid`}
                      />
                      <p className="tabular text-xs text-muted-foreground">
                        {formatINR(bar.repaid)} repaid of {formatINR(bar.of)}
                      </p>
                    </>
                  )}
                  <p className="tabular text-xs text-muted-foreground">
                    {hasEmi
                      ? [
                          `EMI ${formatINR(loan.emi!)} on the ${nth(v.state.emiDay)}`,
                          v.state.endDate &&
                            `ends ${monthYear(v.state.endDate)}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : "No EMI: paid back bit by bit"}
                  </p>
                  {plan && (
                    <p
                      className="tabular border-t pt-2 text-sm"
                      aria-label="Close it by"
                    >
                      {plan.kind === "save" ? (
                        <>
                          To close it by {monthYear(loan.closeBy!)}: set aside{" "}
                          <span className="font-semibold">
                            {formatINR(plan.monthly)} a month
                          </span>{" "}
                          ({formatINR(plan.need)} by then)
                          {plan.interestSaved > 0 &&
                            `, saving ${formatINR(plan.interestSaved)} interest`}
                          . It&apos;s in your Budget, under Save and invest.
                        </>
                      ) : plan.kind === "on-its-own" ? (
                        `Your EMIs close it before ${monthYear(loan.closeBy!)}, nothing extra needed.`
                      ) : (
                        "Your close-by date has passed. Pick a new one in Edit loan."
                      )}
                    </p>
                  )}
                </section>

                {closed ? (
                  <p className="text-sm text-muted-foreground">
                    This loan is closed. It&apos;s left out of what you owe and
                    future EMIs.
                  </p>
                ) : hasEmi ? (
                  <LoanEmiLog loan={loan} today={today} />
                ) : (
                  <LoanRepayments loan={loan} log={log} today={today} />
                )}

                {!closed && hasEmi && (
                  <details className="rounded-2xl border border-border/60 px-3">
                    <summary className="press min-h-11 cursor-pointer py-3 text-sm font-medium">
                      What if I prepay?
                    </summary>
                    <div className="pb-3">
                      <LoanPrepay loan={loan} today={today} />
                    </div>
                  </details>
                )}

                <Button
                  variant="outline"
                  className="min-h-11 w-full"
                  onClick={() => setView("edit")}
                >
                  Edit loan
                </Button>
              </>
            )}

            {view === "owe" && (
              <OweForm loan={loan} left={left} onDone={() => setView("main")} />
            )}

            {view === "edit" && (
              <>
                <LoanDetailsForm loan={loan} onDone={() => setView("main")} />
                <div className="space-y-2 border-t pt-4">
                  {!closed && !loan.cardId && !hasEmi && (
                    <LoanInOverall loan={loan} />
                  )}
                  {!closed && (
                    <Button
                      variant="ghost"
                      className="min-h-11 w-full"
                      onClick={() => setView("close")}
                    >
                      Mark closed
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    className="min-h-11 w-full text-danger"
                    onClick={() => setView("delete")}
                  >
                    Delete loan
                  </Button>
                </div>
              </>
            )}

            {(view === "close" || view === "delete") && (
              <>
                <p className="text-sm">
                  {view === "close"
                    ? "Confirm this loan is fully repaid or foreclosed. What you owe is set to ₹0, it leaves your active loans and EMI reminders, and its history stays."
                    : "Delete this loan and its payment history for good? This can't be undone. Your investments aren't touched."}
                </p>
                {error && (
                  <p role="alert" className="text-sm text-danger">
                    {error}
                  </p>
                )}
                <Button
                  variant={view === "delete" ? "destructive" : "default"}
                  className="min-h-11 w-full"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      setError("");
                      try {
                        const result = await manageLoan({
                          id: loan.id,
                          confirmation:
                            view === "close" ? "CLOSE_LOAN" : "DELETE_LOAN",
                        });
                        if (!result.ok) {
                          setError(result.error);
                          return;
                        }
                        setOpen(false);
                        router.refresh();
                      } catch {
                        setError("Could not update the loan. Try again.");
                      }
                    })
                  }
                >
                  {pending
                    ? "Saving…"
                    : view === "close"
                      ? "Confirm loan is closed"
                      : "Delete loan for good"}
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11 w-full"
                  disabled={pending}
                  onClick={() => {
                    setView("edit");
                    setError("");
                  }}
                >
                  Cancel
                </Button>
              </>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}

/**
 * Change what you owe straight from the loan's sheet (owner, 27 Dec 2026:
 * it was three taps deep). Starts at today's figure; Save sets it.
 */
function OweForm({
  loan,
  left,
  onDone,
}: {
  loan: Loan;
  left: number;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(left);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (amount === null) return;
        start(async () => {
          setError("");
          const result = await confirmLoanBalance({
            id: loan.id,
            outstanding: amount,
            principal: loan.principal,
          });
          if (!result.ok) {
            setError(result.error ?? "Try again.");
            return;
          }
          router.refresh();
          onDone();
        });
      }}
    >
      <Field
        label="What you owe now"
        htmlFor={`owe-${loan.id}`}
        hint="Enter 0 if it's paid off."
      >
        <MoneyInput
          id={`owe-${loan.id}`}
          value={amount}
          onChange={setAmount}
          required
        />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button
        type="submit"
        className="min-h-11 w-full"
        disabled={pending || amount === null}
      >
        {pending ? "Saving…" : "Save"}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full"
        disabled={pending}
        onClick={onDone}
      >
        Cancel
      </Button>
    </form>
  );
}
