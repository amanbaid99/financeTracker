"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sheet } from "./sheet";
import { Button } from "./ui/button";
import { Select } from "./ui/input";
import { Field } from "./forms/field";
import { MoneyInput } from "./money-input";
import { unallocatedHoldings, assignmentRows } from "@/lib/unallocated";
import { holdingLabel } from "@/lib/holding-label";
import { formatINR } from "@/lib/format";
import { saveGoalMapping } from "@/lib/goal-suggestion-actions";
import type { Investment, Link as GoalLink, TrackedGoal } from "@/lib/tracker";

/** Holdings with no goal at all: just the name and value, and a way to link one. */
export function UnallocatedMoney({
  investments,
  links,
  goals,
}: {
  investments: Investment[];
  links: GoalLink[];
  goals: TrackedGoal[];
}) {
  const rows = unallocatedHoldings(investments, links).filter(
    (r) => r.freePercent >= 100,
  );
  const [selected, setSelected] = useState<string | null>(null);
  if (!rows.length) return null;
  const canAssign = links.length === 0 || goals.some((g) => g.confirmedMapping);
  const current = rows.find((r) => r.investment.id === selected);
  return (
    <section aria-labelledby="unallocated-h" className="space-y-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id="unallocated-h" className="text-lg font-bold tracking-tight">
          Not linked to a goal
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {formatINR(rows.reduce((s, r) => s + r.value, 0))}
        </span>
      </div>
      <ul className="surface-card divide-y divide-border/70 rounded-3xl border border-border/60 bg-card px-4">
        {rows.map((r) => (
          <li
            key={r.investment.id}
            className="flex min-h-14 items-center justify-between gap-3 py-2 text-sm"
          >
            <span className="min-w-0 break-words font-medium">
              {holdingLabel(r.investment)}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <b className="tabular">{formatINR(r.value)}</b>
              {canAssign && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelected(r.investment.id)}
                  aria-label={`Link ${holdingLabel(r.investment)} to a goal`}
                >
                  Link
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {current && (
        <AssignSheet
          key={current.investment.id}
          investment={current.investment}
          available={current.value}
          links={links}
          goals={goals}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
function AssignSheet({
  investment,
  available,
  links,
  goals,
  onClose,
}: {
  investment: Investment;
  available: number;
  links: GoalLink[];
  goals: TrackedGoal[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [goalId, setGoalId] = useState("");
  const [amount, setAmount] = useState<number | null>(available);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const active = goals.filter((g) => !g.completed && g.status !== "reached");
  let preview: ReturnType<typeof assignmentRows> | null = null;
  try {
    if (goalId && amount !== null)
      preview = assignmentRows(links, goalId, investment, amount);
  } catch {}
  return (
    <Sheet title="Assign money to a goal" onClose={() => !pending && onClose()}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!preview) return;
          const rows = preview.rows;
          start(async () => {
            setError("");
            try {
              const result = await saveGoalMapping({ goalId, rows });
              if (!result.ok) return setError(result.error);
              onClose();
              router.refresh();
            } catch {
              setError(
                "Connection interrupted. Refresh to check your coverage before retrying.",
              );
            }
          });
        }}
      >
        <p className="text-sm">
          {holdingLabel(investment)} · {formatINR(available)} unassigned
        </p>
        <Field label="Goal" htmlFor="assign-goal">
          <Select
            id="assign-goal"
            value={goalId}
            onChange={(e) => setGoalId(e.target.value)}
          >
            <option value="">Choose a goal</option>
            {active.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        {!active.length && (
          <Link
            href="/goals/new"
            className="inline-flex min-h-11 items-center text-sm text-primary"
          >
            Create a goal first
          </Link>
        )}
        <Field label="Amount to assign" htmlFor="assign-amount">
          <MoneyInput id="assign-amount" value={amount} onChange={setAmount} />
        </Field>
        {preview && (
          <p className="rounded-xl bg-muted/50 p-3 text-sm">
            Assign {formatINR(preview.assigned)} to{" "}
            {active.find((g) => g.id === goalId)?.name}.{" "}
            {formatINR(available - preview.assigned)} stays unassigned. Shares
            are stored to two decimal places.
          </p>
        )}
        {goalId && !preview && (
          <p role="alert" className="text-sm text-danger">
            Enter an amount within the unassigned value. Very small amounts may
            be below the supported share precision.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          This changes goal coverage only. It does not move money, start a SIP
          or make this holding suitable for the goal. Other goals keep their
          shares.
        </p>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button className="w-full" disabled={!preview || pending}>
          {pending ? "Saving…" : "Confirm allocation"}
        </Button>
      </form>
    </Sheet>
  );
}
