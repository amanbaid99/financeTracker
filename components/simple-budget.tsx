"use client";

import { Plus, Sparkles } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatINR } from "@/lib/format";
import { saveBudgetIdea } from "@/lib/budget-idea-actions";
import { saveSimpleBudget } from "@/lib/simple-budget-actions";
import {
  budgetEmis,
  budgetShares,
  budgetView,
  fillFromGoals,
  settle,
  type BudgetShare,
  type Emi,
  type FixedLine,
  type SaveLine,
  type SimpleBudget,
} from "@/lib/simple-budget";
import { cn, EDITABLE } from "@/lib/utils";

const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;

type Saver = (b: SimpleBudget) => Promise<{ ok: boolean; error?: string }>;
/** Where edits go: the budget, or the idea you're looking at. */
const SaveTo = createContext<Saver>(saveSimpleBudget);

/** What a goal needs a month, in the Goals order. Used by Fill from goals. */
export interface GoalNeed {
  id: string;
  name: string;
  type: string;
  /** Required a month from your own saving. */
  required: number;
  /** Your own SIPs on this goal a month. */
  ownMonthly: number;
}

export interface Option {
  id: string;
  label: string;
}

type SheetState =
  | { kind: "salary" }
  | { kind: "fixed"; line: FixedLine | null }
  | { kind: "save"; value?: number }
  | { kind: "line"; line: SaveLine | null }
  | { kind: "funds" }
  | { kind: "emi"; emi: Emi }
  | { kind: "personal" }
  | { kind: "fill" }
  | null;

/**
 * Budget, like the owner's sheet: salary, fixed costs, EMIs from loans,
 * Save and invest, and Personal is what's left. Then the Save and invest
 * lines, with mutual funds taking the rest, split equally.
 */
export function SimpleBudgetBoard({
  budget: given,
  emis,
  goals,
  funds,
  needs = [],
  ideaId,
}: {
  budget: SimpleBudget;
  /** What each goal needs a month, beside your SIPs. */
  needs?: GoalNeed[];
  emis: Emi[];
  /** Goals a Save and invest line can be for. */
  goals: Option[];
  /** Mutual funds you hold. */
  funds: Option[];
  /** Looking at a budget idea: edits save to it, not to the budget. */
  ideaId?: string;
}) {
  // Personal stays what you set; Save and invest takes the rest (settle).
  const budget = settle(given, emis);
  const save: Saver = (b) =>
    ideaId
      ? saveBudgetIdea({ id: ideaId, budget: settle(b, emis) })
      : saveSimpleBudget(settle(b, emis));
  const [sheet, setSheet] = useState<SheetState>(null);
  const close = () => setSheet(null);
  const v = budgetView(budget, emis);
  const goalName = (id: string | null) => goals.find((g) => g.id === id)?.label;
  const over = v.personal < 0;
  const shares = budgetShares(
    budget.salary,
    v.fixedTotal + v.emiTotal,
    budget.save,
  );

  if (budget.salary <= 0 && sheet === null)
    return (
      <section className="space-y-3 rounded-2xl border bg-card p-4 lg:mx-auto lg:max-w-xl">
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
    <SaveTo.Provider value={save}>
      {/* Phone: one column. Laptop: the summary across the top, then the
          month's lines beside where Save and invest goes, read left to right. */}
      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6 lg:gap-y-8 lg:space-y-0">
        <section
          aria-label="Personal"
          className="hero-card rounded-[28px] p-5 lg:col-span-2 lg:p-7"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-hero-muted">Personal</p>
              <p
                className={cn(
                  "tabular mt-1 text-4xl font-semibold tracking-tight lg:text-5xl",
                  over ? "text-hero-danger" : "text-hero-accent",
                )}
              >
                {signed(v.personal)}
              </p>
              <p className="mt-1.5 text-sm text-hero-muted">
                {over
                  ? "Over your salary. Lower a cost or Save and invest."
                  : "Left for you each month"}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs text-hero-muted">Salary</p>
              <p className="tabular mt-0.5 text-base font-semibold lg:text-lg">
                {formatINR(budget.salary)}
              </p>
            </div>
          </div>
          <SplitBar shares={shares} />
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
              {budgetEmis(budget, emis).map((e) => (
                <Row
                  key={e.id}
                  label={`${e.name} EMI`}
                  detail={e.edited ? "Changed by you" : undefined}
                  amount={e.amount}
                  onEdit={() => setSheet({ kind: "emi", emi: e })}
                />
              ))}
              <Row
                label="Save and invest"
                amount={budget.save}
                onEdit={() => setSheet({ kind: "save" })}
              />
              <Row
                label="Personal"
                amount={v.personal}
                danger={over}
                onEdit={() => setSheet({ kind: "personal" })}
              />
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
              <li>
                <button
                  type="button"
                  aria-label="Edit Mutual funds"
                  disabled={funds.length === 0}
                  onClick={() => setSheet({ kind: "funds" })}
                  className="press block w-full py-3 text-left"
                >
                  <span className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        Mutual funds
                      </span>
                    </span>
                    <span
                      className={cn(
                        "tabular shrink-0 text-sm font-semibold",
                        v.mutualFunds < 0 && "text-danger",
                      )}
                    >
                      {signed(v.mutualFunds)}
                    </span>
                  </span>
                </button>
              </li>
            </ul>
            {needs.length > 0 && (
              <AddRow
                text="Fill from goals"
                icon={Sparkles}
                onClick={() => setSheet({ kind: "fill" })}
              />
            )}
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
      </div>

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
          value={sheet.value ?? budget.save}
          // Setting it directly moves Personal to match.
          apply={(n) => ({ ...budget, save: n, personal: undefined })}
          hint="Personal changes to match, and stays there."
          onClose={close}
        />
      )}
      {sheet?.kind === "emi" && (
        <AmountSheet
          title={`${sheet.emi.name} EMI`}
          label="EMI for the budget, a month"
          value={budget.emiOverrides[sheet.emi.id] ?? sheet.emi.emi}
          apply={(n) => ({
            ...budget,
            emiOverrides: { ...budget.emiOverrides, [sheet.emi.id]: n },
          })}
          reset={
            sheet.emi.id in budget.emiOverrides
              ? {
                  text: `Use the loan's EMI (${formatINR(sheet.emi.emi)})`,
                  budget: {
                    ...budget,
                    emiOverrides: Object.fromEntries(
                      Object.entries(budget.emiOverrides).filter(
                        ([id]) => id !== sheet.emi.id,
                      ),
                    ),
                  },
                }
              : undefined
          }
          hint="Only changes the budget. Your loan stays as it is."
          onClose={close}
        />
      )}
      {sheet?.kind === "personal" && (
        <AmountSheet
          title="Personal"
          label="Personal, a month"
          value={Math.max(0, v.personal)}
          apply={(n) => ({ ...budget, personal: n })}
          check={(n) =>
            budget.salary - v.fixedTotal - v.emiTotal - n < 0
              ? "That's more than what's left after fixed costs and EMIs."
              : null
          }
          hint="Personal stays at this. Save and invest gets the rest, so a raise goes to it."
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
      {sheet?.kind === "fill" && (
        <FillSheet
          budget={budget}
          needs={needs}
          free={budget.salary - v.fixedTotal - v.emiTotal}
          goalName={goalName}
          onClose={close}
        />
      )}
      {sheet?.kind === "funds" && (
        <FundsSheet budget={budget} funds={funds} onClose={close} />
      )}
    </SaveTo.Provider>
  );
}

function Row({
  label,
  detail,
  amount,
  onEdit,
  strong,
  danger,
}: {
  label: string;
  detail?: string;
  amount: number;
  onEdit: () => void;
  strong?: boolean;
  danger?: boolean;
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
        <span
          className={cn(
            "tabular shrink-0 text-sm font-semibold",
            EDITABLE,
            danger && "text-danger",
          )}
        >
          {signed(amount)}
        </span>
      </button>
    </li>
  );
}

function AddRow({
  text,
  onClick,
  icon: Icon = Plus,
}: {
  text: string;
  onClick: () => void;
  icon?: typeof Plus;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex min-h-11 w-full items-center gap-2 border-t py-2 text-sm font-medium text-primary"
    >
      <Icon className="size-4" aria-hidden />
      {text}
    </button>
  );
}

function AmountSheet({
  title,
  label,
  value,
  apply,
  check,
  reset,
  hint,
  onClose,
}: {
  title: string;
  label: string;
  value: number;
  apply: (n: number) => SimpleBudget;
  /** An error to show instead of saving, or null. */
  check?: (n: number) => string | null;
  /** A second button that saves this budget instead. */
  reset?: { text: string; budget: SimpleBudget };
  hint?: string;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(value || null);
  const [problem, setProblem] = useState<string | null>(null);
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const p = check?.(amount ?? 0) ?? null;
          setProblem(p);
          if (!p) run(() => persist(apply(amount ?? 0)));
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
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        {problem && (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft p-2 text-sm text-danger"
          >
            {problem}
          </p>
        )}
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {reset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() => run(() => persist(reset.budget))}
          >
            {reset.text}
          </Button>
        )}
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
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            persist(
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
                ? run(() => persist(save(budget, null)))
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
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Mutual funds to split" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            persist({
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

const SHARE = {
  expenses: { label: "Expenses", short: null, bar: "bg-hero-muted/45" },
  save: {
    label: "Save and invest",
    short: "Savings",
    bar: "bg-hero-foreground",
  },
  personal: { label: "Personal", short: null, bar: "bg-hero-accent" },
} as const;

/**
 * Where the salary goes, as one bar and three figures: all expenses (fixed
 * costs and EMIs), Save and invest, and Personal, each with its share.
 */
function SplitBar({ shares }: { shares: BudgetShare[] }) {
  const whole = Math.max(
    1,
    shares.reduce((s, x) => s + Math.max(0, x.amount), 0),
  );
  return (
    <div className="mt-5 border-t border-white/10 pt-4 lg:mt-6 lg:pt-5">
      <div
        className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-hero-chip"
        aria-hidden
      >
        {shares.map((x) =>
          x.amount > 0 ? (
            <span
              key={x.key}
              className={cn(
                "h-full first:rounded-l-full last:rounded-r-full",
                SHARE[x.key].bar,
              )}
              style={{ width: `${(x.amount / whole) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 lg:mt-4 lg:gap-6">
        {shares.map((x) => (
          <div key={x.key} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs text-hero-muted">
              <span
                className={cn("size-2 shrink-0 rounded-full", SHARE[x.key].bar)}
                aria-hidden
              />
              {SHARE[x.key].short ? (
                <>
                  <span className="truncate lg:hidden">
                    {SHARE[x.key].short}
                  </span>
                  <span className="hidden truncate lg:inline">
                    {SHARE[x.key].label}
                  </span>
                </>
              ) : (
                <span className="truncate">{SHARE[x.key].label}</span>
              )}
            </dt>
            <dd className="mt-1">
              <span
                className={cn(
                  "tabular block text-lg font-semibold lg:text-xl",
                  x.amount < 0 && "text-hero-danger",
                )}
              >
                {x.pct}%
              </span>
              <span className="tabular block truncate text-xs text-hero-muted">
                {signed(x.amount)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Fill from goals: one amount for Save and invest, given to each goal in the
 * Goals order up to what it needs, then your other lines, then mutual funds.
 * Shows the result first; nothing changes until Save.
 */
function FillSheet({
  budget,
  needs,
  free,
  goalName,
  onClose,
}: {
  budget: SimpleBudget;
  needs: GoalNeed[];
  /** Salary less fixed costs and EMIs: the most Save and invest can be. */
  free: number;
  goalName: (id: string | null) => string | undefined;
  onClose: () => void;
}) {
  const goals = needs.map((n) => ({
    id: n.id,
    name: n.name,
    required: n.required,
  }));
  const wanted =
    goals.reduce((s, g) => s + g.required, 0) +
    budget.lines
      .filter((l) => !l.goalId || !goals.some((g) => g.id === l.goalId))
      .reduce((s, l) => s + l.amount, 0);
  const [amount, setAmount] = useState<number | null>(
    budget.save > 0 ? budget.save : Math.max(0, Math.min(wanted, free)) || null,
  );
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  const next = fillFromGoals(budget, amount ?? 0, goals);
  const rest = budgetView(next, []).mutualFunds;
  const over = (amount ?? 0) > free;
  return (
    <Sheet title="Fill from goals" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          // Save and invest is set here, so Personal moves to match.
          run(() => persist({ ...next, personal: undefined }));
        }}
      >
        <p className="text-sm text-muted-foreground">
          Each goal gets all it needs a month, in the order on Goals. Then your
          other lines, and the rest goes to mutual funds. Change any line after.
        </p>
        <Field label="Save and invest, a month" htmlFor="fill-amount">
          <MoneyInput
            id="fill-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        {over && (
          <p className="text-xs text-warning">
            That&apos;s more than the {formatINR(Math.max(0, free))} left after
            fixed costs and EMIs, so Personal goes below zero.
          </p>
        )}
        <ul
          className="divide-y rounded-xl border px-3"
          aria-label="Save and invest after filling"
        >
          {next.lines.map((l) => {
            const need = needs.find((n) => n.id === l.goalId);
            return (
              <li
                key={l.id}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <span className="min-w-0">
                  <span className="block break-words font-medium">
                    {l.name}
                  </span>
                  {need ? (
                    <span className="tabular block text-xs text-muted-foreground">
                      For {goalName(l.goalId) ?? need.name} · needs{" "}
                      {formatINR(need.required)}
                    </span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    "tabular shrink-0 font-semibold",
                    need && l.amount < need.required && "text-warning",
                  )}
                >
                  {formatINR(l.amount)}
                </span>
              </li>
            );
          })}
          <li className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span className="font-medium">Mutual funds</span>
            <span className="tabular shrink-0 font-semibold">
              {formatINR(Math.max(0, rest))}
            </span>
          </li>
        </ul>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}
