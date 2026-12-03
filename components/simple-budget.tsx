"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatINR } from "@/lib/format";
import { saveSimpleBudget } from "@/lib/simple-budget-actions";
import {
  budgetView,
  type Emi,
  type FixedLine,
  type SaveLine,
  type SimpleBudget,
} from "@/lib/simple-budget";
import { cn } from "@/lib/utils";

const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;

export interface Option {
  id: string;
  label: string;
}

type SheetState =
  | { kind: "salary" }
  | { kind: "fixed"; line: FixedLine | null }
  | { kind: "save" }
  | { kind: "line"; line: SaveLine | null }
  | { kind: "funds" }
  | null;

/**
 * Budget, like the owner's sheet: salary, fixed costs, EMIs from loans,
 * Save and invest, and Personal is what's left. Then the Save and invest
 * lines, with mutual funds taking the rest, split equally.
 */
export function SimpleBudgetBoard({
  budget,
  emis,
  goals,
  funds,
}: {
  budget: SimpleBudget;
  emis: Emi[];
  /** Goals a Save and invest line can be for. */
  goals: Option[];
  /** Mutual funds you hold. */
  funds: Option[];
}) {
  const [sheet, setSheet] = useState<SheetState>(null);
  const close = () => setSheet(null);
  const v = budgetView(budget, emis);
  const goalName = (id: string | null) => goals.find((g) => g.id === id)?.label;
  const fundName = (id: string) =>
    funds.find((f) => f.id === id)?.label ?? "A fund you removed";
  const over = v.personal < 0;

  if (budget.salary <= 0 && sheet === null)
    return (
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <p className="text-sm">
          Start with your monthly salary. Then add your fixed costs and how much
          you save and invest.
        </p>
        <Button
          className="min-h-11 w-full"
          onClick={() => setSheet({ kind: "salary" })}
        >
          Add your salary
        </Button>
      </section>
    );

  return (
    <>
      <section aria-label="Personal" className="hero-card rounded-[28px] p-5">
        <p className="text-sm text-hero-muted">Personal</p>
        <p
          className={cn(
            "tabular mt-1 text-4xl font-semibold tracking-tight",
            over ? "text-hero-danger" : "text-hero-accent",
          )}
        >
          {signed(v.personal)}
        </p>
        <p className="mt-2 text-sm text-hero-muted">
          {over
            ? "Over your salary. Lower a cost or Save and invest."
            : "Left for you each month"}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
          <div>
            <dt className="text-xs text-hero-muted">Salary</dt>
            <dd className="tabular text-lg font-semibold">
              {formatINR(budget.salary)}
            </dd>
          </div>
          <div className="text-right">
            <dt className="text-xs text-hero-muted">Save and invest</dt>
            <dd className="tabular text-lg font-semibold">
              {formatINR(budget.save)}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="month-title" className="space-y-2">
        <h2 id="month-title" className="text-lg font-semibold">
          Each month
        </h2>
        <div className="rounded-2xl border bg-card px-4">
          <ul className="divide-y" aria-label="Budget lines">
            <Row
              label="Salary"
              amount={budget.salary}
              onEdit={() => setSheet({ kind: "salary" })}
              strong
            />
            {budget.fixed.map((f) => (
              <Row
                key={f.id}
                label={f.name}
                amount={f.amount}
                onEdit={() => setSheet({ kind: "fixed", line: f })}
              />
            ))}
            {v.emiTotal > 0 && (
              <li className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">EMIs</p>
                  <p className="text-xs text-muted-foreground">
                    From your loans: {emis.map((e) => e.name).join(", ")}
                  </p>
                </div>
                <span className="tabular shrink-0 text-sm font-semibold">
                  {formatINR(v.emiTotal)}
                </span>
              </li>
            )}
            <Row
              label="Save and invest"
              amount={budget.save}
              onEdit={() => setSheet({ kind: "save" })}
            />
            <li className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Personal</p>
                <p className="text-xs text-muted-foreground">
                  What&apos;s left
                </p>
              </div>
              <span
                className={cn(
                  "tabular shrink-0 text-sm font-semibold",
                  over && "text-danger",
                )}
              >
                {signed(v.personal)}
              </span>
            </li>
          </ul>
          <AddRow
            text="Add a fixed cost"
            onClick={() => setSheet({ kind: "fixed", line: null })}
          />
        </div>
      </section>

      <section aria-labelledby="save-title" className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 id="save-title" className="text-lg font-semibold">
            Save and invest
          </h2>
          <span className="tabular text-sm text-muted-foreground">
            {formatINR(budget.save)} a month
          </span>
        </div>
        <div className="rounded-2xl border bg-card px-4">
          <ul className="divide-y" aria-label="Save and invest lines">
            {budget.lines.map((l) => (
              <Row
                key={l.id}
                label={l.name}
                detail={
                  goalName(l.goalId) ? `For ${goalName(l.goalId)}` : undefined
                }
                amount={l.amount}
                onEdit={() => setSheet({ kind: "line", line: l })}
              />
            ))}
            <li className="py-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">Mutual funds</p>
                  <p className="text-xs text-muted-foreground">
                    {v.mutualFunds < 0
                      ? "Your lines add up to more than Save and invest"
                      : budget.fundIds.length
                        ? `What's left, split equally across ${budget.fundIds.length} fund${budget.fundIds.length === 1 ? "" : "s"}`
                        : "What's left"}
                  </p>
                </div>
                <span
                  className={cn(
                    "tabular shrink-0 text-sm font-semibold",
                    v.mutualFunds < 0 && "text-danger",
                  )}
                >
                  {signed(v.mutualFunds)}
                </span>
              </div>
              {v.funds.length > 0 && (
                <ul
                  className="mt-2 space-y-1.5 rounded-xl bg-muted/50 p-3"
                  aria-label="Mutual fund split"
                >
                  {v.funds.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-baseline justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 break-words">
                        {fundName(f.id)}
                      </span>
                      <span className="tabular shrink-0">
                        {formatINR(f.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {funds.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 min-h-11 w-full"
                  onClick={() => setSheet({ kind: "funds" })}
                >
                  {budget.fundIds.length
                    ? "Change funds"
                    : "Choose funds to split this"}
                </Button>
              )}
            </li>
          </ul>
          <AddRow
            text="Add a line"
            onClick={() => setSheet({ kind: "line", line: null })}
          />
          <p className="tabular flex items-baseline justify-between border-t py-3 text-sm font-semibold">
            <span>Total</span>
            <span>{formatINR(budget.save)}</span>
          </p>
        </div>
      </section>

      {sheet?.kind === "salary" && (
        <AmountSheet
          title="Monthly salary"
          label="Salary in hand, a month"
          value={budget.salary}
          apply={(n) => ({ ...budget, salary: n })}
          onClose={close}
        />
      )}
      {sheet?.kind === "save" && (
        <AmountSheet
          title="Save and invest"
          label="Save and invest, a month"
          value={budget.save}
          apply={(n) => ({ ...budget, save: n })}
          onClose={close}
        />
      )}
      {sheet?.kind === "fixed" && (
        <LineSheet
          title={sheet.line ? `Edit ${sheet.line.name}` : "Add a fixed cost"}
          line={sheet.line ? { ...sheet.line, goalId: null } : null}
          budget={budget}
          save={(b, l) =>
            l === null
              ? { ...b, fixed: b.fixed.filter((f) => f.id !== sheet.line!.id) }
              : sheet.line
                ? {
                    ...b,
                    fixed: b.fixed.map((f) =>
                      f.id === l.id
                        ? { id: l.id, name: l.name, amount: l.amount }
                        : f,
                    ),
                  }
                : {
                    ...b,
                    fixed: [
                      ...b.fixed,
                      { id: newId("fixed"), name: l.name, amount: l.amount },
                    ],
                  }
          }
          placeholder="e.g. Rent"
          onClose={close}
        />
      )}
      {sheet?.kind === "line" && (
        <LineSheet
          title={sheet.line ? `Edit ${sheet.line.name}` : "Add a line"}
          line={sheet.line}
          budget={budget}
          goals={goals}
          save={(b, l) =>
            l === null
              ? { ...b, lines: b.lines.filter((x) => x.id !== sheet.line!.id) }
              : sheet.line
                ? { ...b, lines: b.lines.map((x) => (x.id === l.id ? l : x)) }
                : { ...b, lines: [...b.lines, { ...l, id: newId("line") }] }
          }
          placeholder="e.g. Emergency"
          onClose={close}
        />
      )}
      {sheet?.kind === "funds" && (
        <FundsSheet budget={budget} funds={funds} onClose={close} />
      )}
    </>
  );
}

function Row({
  label,
  detail,
  amount,
  onEdit,
  strong,
}: {
  label: string;
  detail?: string;
  amount: number;
  onEdit: () => void;
  strong?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        className="press flex min-h-11 w-full items-center gap-3 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block break-words text-sm",
              strong ? "font-semibold" : "font-medium",
            )}
          >
            {label}
          </span>
          {detail && (
            <span className="block text-xs text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
        <span className="tabular shrink-0 text-sm font-semibold">
          {formatINR(amount)}
        </span>
        <Pencil
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </button>
    </li>
  );
}

function AddRow({ text, onClick }: { text: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex min-h-11 w-full items-center gap-2 border-t py-2 text-sm font-medium text-primary"
    >
      <Plus className="size-4" aria-hidden />
      {text}
    </button>
  );
}

function AmountSheet({
  title,
  label,
  value,
  apply,
  onClose,
}: {
  title: string;
  label: string;
  value: number;
  apply: (n: number) => SimpleBudget;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(value || null);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveSimpleBudget(apply(amount ?? 0)));
        }}
      >
        <Field label={label} htmlFor="b-amount">
          <MoneyInput
            id="b-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}

function LineSheet({
  title,
  line,
  budget,
  goals,
  save,
  placeholder,
  onClose,
}: {
  title: string;
  line: SaveLine | null;
  budget: SimpleBudget;
  /** Shown only for Save and invest lines. */
  goals?: Option[];
  /** The budget after this change; `null` deletes the line. */
  save: (b: SimpleBudget, l: SaveLine | null) => SimpleBudget;
  placeholder: string;
  onClose: () => void;
}) {
  const [name, setName] = useState(line?.name ?? "");
  const [amount, setAmount] = useState<number | null>(line?.amount ?? null);
  const [goalId, setGoalId] = useState(line?.goalId ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveSimpleBudget(
              save(budget, {
                id: line?.id ?? "new",
                name: name.trim(),
                amount: amount ?? 0,
                goalId: goals && goalId ? goalId : null,
              }),
            ),
          );
        }}
      >
        <Field label="Name" htmlFor="l-name">
          <Input
            id="l-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder={placeholder}
            required
          />
        </Field>
        <Field label="Amount a month" htmlFor="l-amount">
          <MoneyInput
            id="l-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        {goals && (
          <Field label="For a goal (optional)" htmlFor="l-goal">
            <select
              id="l-goal"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="min-h-11 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">No goal</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </Field>
        )}
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {line && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "ghost"}
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? run(() => saveSimpleBudget(save(budget, null)))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

function FundsSheet({
  budget,
  funds,
  onClose,
}: {
  budget: SimpleBudget;
  funds: Option[];
  onClose: () => void;
}) {
  const [picked, setPicked] = useState(() => new Set(budget.fundIds));
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Mutual funds to split" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveSimpleBudget({
              ...budget,
              fundIds: funds.filter((f) => picked.has(f.id)).map((f) => f.id),
            }),
          );
        }}
      >
        <p className="text-sm text-muted-foreground">
          What&apos;s left of Save and invest is split equally across these.
        </p>
        <ul className="divide-y rounded-xl border px-3">
          {funds.map((f) => (
            <li key={f.id}>
              <label className="flex min-h-11 items-center gap-3 py-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={picked.has(f.id)}
                  onChange={(e) => {
                    const next = new Set(picked);
                    if (e.target.checked) next.add(f.id);
                    else next.delete(f.id);
                    setPicked(next);
                  }}
                />
                <span className="min-w-0 break-words">{f.label}</span>
              </label>
            </li>
          ))}
        </ul>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}
