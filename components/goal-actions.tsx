"use client";

import { ChevronRight, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { GoalForm } from "@/components/goal-form";
import {
  InvestmentSheet,
  investmentSub,
  investmentTitle,
} from "@/components/investment-sheet";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { deleteGoal } from "@/lib/actions";
import { formatINR } from "@/lib/format";
import type { Investment, Link, TrackedGoal } from "@/lib/tracker";

export function EditGoalButton({
  goal,
  today,
}: {
  goal: TrackedGoal;
  today: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Pencil /> Edit
      </Button>
      {open && (
        <Sheet title="Edit goal" onClose={close}>
          <GoalForm
            goal={goal}
            today={today}
            onSaved={() => {
              router.refresh();
              close();
            }}
          />
        </Sheet>
      )}
    </>
  );
}

export function InvestmentRow({
  investment,
  value,
  sip,
  percent,
  onClick,
}: {
  investment: Investment;
  value: number;
  sip: number;
  percent: number;
  onClick: () => void;
}) {
  const title = investmentTitle(investment);
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-label={`Edit ${title}`}
        className="flex w-full items-center gap-3 py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {investmentSub(investment)}
            {sip > 0 ? ` · ${formatINR(sip)}/mo` : ""}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="tabular block text-sm">{formatINR(value)}</span>
          {percent < 99.5 && (
            <span className="block text-xs text-muted-foreground">
              {Math.max(1, Math.round(percent))}% of it
            </span>
          )}
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </button>
    </li>
  );
}

type Open = {
  investment: Investment | null;
  percent: number | null;
  /** Start on "One I already have" with this one picked. */
  pick?: string;
} | null;

export function GoalInvestments({
  goal,
  investments,
  links,
}: {
  goal: TrackedGoal;
  investments: Investment[];
  links: Link[];
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  return (
    <section className="space-y-1" aria-labelledby="inv-h">
      <div className="flex items-center justify-between gap-3">
        <h2 id="inv-h" className="text-sm font-semibold">
          Covered by
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-mr-2 text-primary"
          onClick={() => setOpen({ investment: null, percent: null })}
        >
          <Plus /> Add investment
        </Button>
      </div>
      {goal.lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing yet. Add an investment to cover this goal, or choose one you
          already have.
        </p>
      ) : (
        <ul className="divide-y">
          {goal.lines.map((l) => (
            <InvestmentRow
              key={l.investment.id}
              investment={l.investment}
              value={l.value}
              sip={l.monthlySip}
              percent={l.percent}
              onClick={() => setOpen({ investment: l.investment, percent: l.percent })}
            />
          ))}
        </ul>
      )}
      {open && (
        <InvestmentSheet
          goalId={goal.id}
          goalName={goal.name}
          linkedIds={goal.lines.map((line) => line.investment.id)}
          investment={open.investment}
          percent={open.percent}
          investments={investments}
          links={links}
          onClose={close}
          fromPlan={false}
        />
      )}
    </section>
  );
}

export function DeleteGoalButton({ id, loanId }: { id: string; loanId?: string | null }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant={confirm ? "destructive" : "ghost"}
        size="sm"
        disabled={pending}
        onClick={() => {
          if (!confirm) return setConfirm(true);
          start(async () => {
            const res = await deleteGoal(id);
            if (res.ok) {
              router.replace("/goals");
              router.refresh();
            }
          });
        }}
      >
        {confirm ? "Tap again to delete this goal" : "Delete goal"}
      </Button>
      {confirm && (
        <p className="text-xs text-muted-foreground">
          Its investments stay; they&apos;re just unlinked. {loanId&&"The loan remains active. To record repayment or foreclosure, use Manage loan in Net worth."}
        </p>
      )}
    </div>
  );
}
