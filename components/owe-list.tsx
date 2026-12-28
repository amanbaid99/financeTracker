import { ChevronRight, Landmark } from "lucide-react";
import { AddLoan } from "@/components/add-loan";
import { LoanManagement } from "@/components/loan-management";
import { Progress } from "@/components/ui/progress";
import { formatINR } from "@/lib/format";
import { monthYear } from "@/lib/goal-summary";
import type { Repayment } from "@/lib/data";
import { closePlan } from "@/lib/loan-close";
import { loanView, repaidBar, type Loan } from "@/lib/loans";

/** What you owe: each loan's balance and how much is repaid. Tap one to manage the loan. */
export function OweList({
  loans,
  today,
  repayments = [],
}: {
  loans: Loan[];
  today: string;
  /** Payments logged on loans with no EMI. */
  repayments?: Repayment[];
}) {
  const all = loans.map((l) => loanView(l, today));
  const views = all
    .filter((v) => !v.closed)
    // Smallest balance first, always (owner, 21 Dec 2026).
    .sort((a, b) => a.state.balance - b.state.balance);
  const total = views.reduce((s, v) => s + v.state.balance, 0);
  return (
    // Heading above the card, like every other section, so it lines up with
    // What you own beside it on a laptop.
    <section aria-labelledby="owe-h" className="space-y-2">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 id="owe-h" className="text-lg font-bold tracking-tight">
          What you owe
        </h2>
        <span className="flex items-center gap-1">
          <span className="tabular text-sm text-muted-foreground">
            {formatINR(total)}
          </span>
          <AddLoan />
        </span>
      </div>
      <div className="surface-card rounded-3xl border border-border/60 bg-card px-4 py-2">
        {views.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">No active loans.</p>
        ) : (
          <ul className="divide-y">
            {views.map((v) => (
              <LoanRow
                key={v.loan.id}
                view={v}
                today={today}
                repayments={repayments}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/**
 * One loan as a row: name, what's left, the repaid bar, the EMI or end date,
 * and what closing it by its date takes. Tap it to open the loan's sheet.
 */
function LoanRow({
  view: v,
  today,
  repayments,
}: {
  view: ReturnType<typeof loanView>;
  today: string;
  repayments: Repayment[];
}) {
  const bar = repaidBar(v, repayments);
  const plan = closePlan(v.state, v.loan.closeBy, today);
  return (
    <li className="py-2">
      <LoanManagement
        loan={v.loan}
        today={today}
        log={repayments.filter((r) => r.loanId === v.loan.id)}
      >
        <span
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"
          aria-hidden
        >
          <Landmark className="size-4" />
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="break-words text-sm font-medium">
              {v.loan.name}
            </span>
            <span className="tabular text-sm">
              {formatINR(v.state.balance)}
            </span>
          </span>
          {bar ? (
            <Progress
              className="h-1.5"
              value={(bar.repaid / bar.of) * 100}
              tone="neutral"
              label={`${v.loan.name} repaid`}
            />
          ) : null}
          <span className="tabular block text-xs text-muted-foreground">
            {bar
              ? `${repaidPct(bar.repaid, bar.of)} repaid`
              : v.state.emi > 0
                ? `${formatINR(v.state.emi)} a month`
                : "No EMI"}
            {v.state.endDate ? ` · ends ${monthYear(v.state.endDate)}` : ""}
          </span>
          {plan?.kind === "save" ? (
            <span className="tabular block text-xs font-medium text-warning">
              {formatINR(plan.monthly)} a month to close it by{" "}
              {monthYear(v.loan.closeBy!)}
            </span>
          ) : null}
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </LoanManagement>
    </li>
  );
}

/**
 * On Goals, under your goals (owner, 26 Dec 2026): loans with a Close it by
 * date, so the date can be changed from there too. Tap one for its sheet;
 * Edit loan has the date. Nothing shows when no loan has a date.
 */
export function LoansToClose({
  loans,
  today,
  repayments = [],
}: {
  loans: Loan[];
  today: string;
  repayments?: Repayment[];
}) {
  const views = loans
    .map((l) => loanView(l, today))
    .filter((v) => !v.closed && !!v.loan.closeBy && !v.loan.cardId)
    .sort((a, b) => a.loan.closeBy!.localeCompare(b.loan.closeBy!));
  if (views.length === 0) return null;
  return (
    <section aria-labelledby="close-h" className="space-y-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id="close-h" className="text-lg font-bold tracking-tight">
          Loans to close
        </h2>
        <span className="text-xs text-muted-foreground">Paid from Budget</span>
      </div>
      <ul className="surface-card divide-y rounded-3xl border border-border/60 bg-card px-4 py-2">
        {views.map((v) => (
          <LoanRow
            key={v.loan.id}
            view={v}
            today={today}
            repayments={repayments}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * Share repaid as a whole percent (owner, 28 Dec 2026: just the percent on
 * the row; the amounts are in the loan's sheet). "Under 1%" once anything
 * is paid, so a start doesn't read as 0%.
 */
export function repaidPct(repaid: number, of: number): string {
  if (of <= 0) return "0%";
  const pct = Math.floor((repaid / of) * 100);
  return pct === 0 && repaid > 0 ? "Under 1%" : `${Math.min(100, pct)}%`;
}
