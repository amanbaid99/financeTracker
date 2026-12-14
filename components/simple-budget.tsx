"use client";

import { ChevronDown, Plus } from "lucide-react";
import { GoalIcon } from "@/components/goal-icon";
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
  settle,
  type BudgetShare,
  type Emi,
  type FixedLine,
  type SaveLine,
  type SimpleBudget,
} from "@/lib/simple-budget";
import {
  ON_GOAL,
  pinKey,
  splitSave,
  type SplitGoal,
  type SplitGoalInput,
} from "@/lib/save-split";
import { cn, EDITABLE } from "@/lib/utils";

const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;

type Saver = (b: SimpleBudget) => Promise<{ ok: boolean; error?: string }>;
/** Where edits go: the budget, or the idea you're looking at. */
const SaveTo = createContext<Saver>(saveSimpleBudget);

export interface Option {
  id: string;
  label: string;
}

type SheetState =
  | { kind: "salary" }
  | { kind: "fixed"; line: FixedLine | null }
  | { kind: "save"; value?: number }
  | { kind: "goal"; goal: SplitGoal }
  | { kind: "emi"; emi: Emi }
  | { kind: "personal" }
  | null;

/**
 * Budget, like the owner's sheet: salary, fixed costs, EMIs from loans,
 * Personal (what you set) and Save and invest (the rest). Then Save and
 * invest split by goal, with the holdings under each (lib/save-split.ts).
 */
export function SimpleBudgetBoard({
  budget: given,
  emis,
  goals,
  ideaId,
}: {
  budget: SimpleBudget;
  emis: Emi[];
  /** Goals in the Goals order, each with what it needs and its holdings. */
  goals: SplitGoalInput[];
  /** Looking at a budget idea: edits save to it, not to the budget. */
  ideaId?: string;
}) {
  // Personal stays what you set; Save and invest takes the rest (settle).
  const budget = settle(given, emis);
  // Only amounts you set on a holding are kept; older lines are dropped.
  const tidy = (b: SimpleBudget) =>
    settle(
      { ...b, lines: b.lines.filter((l) => l.holdingId || l.wholeGoal) },
      emis,
    );
  const save: Saver = (b) =>
    ideaId
      ? saveBudgetIdea({ id: ideaId, budget: tidy(b) })
      : saveSimpleBudget(tidy(b));
  const [sheet, setSheet] = useState<SheetState>(null);
  const close = () => setSheet(null);
  const v = budgetView(budget, emis);
  const pins = new Map(
    budget.lines.flatMap((l) =>
      l.goalId && (l.holdingId || l.wholeGoal)
        ? [[pinKey(l.goalId, l.holdingId ?? ON_GOAL), l.amount] as const]
        : [],
    ),
  );
  const split = splitSave(budget.save, goals, pins);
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
          {split.over > 0 && (
            <p
              role="alert"
              className="rounded-lg bg-warning-soft p-2 text-sm text-warning"
            >
              Save and invest is {formatINR(split.over)} less than the amounts
              you set, so the last ones were cut to fit.
            </p>
          )}
          {split.goals.length === 0 ? (
            <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
              Add a goal with a date to split Save and invest by goal.
            </p>
          ) : (
            <div className="rounded-2xl border bg-card px-4">
              <ul className="divide-y" aria-label="Save and invest by goal">
                {split.goals.map((g) => (
                  <GoalSplitRow
                    key={g.id}
                    goal={g}
                    onEdit={() => setSheet({ kind: "goal", goal: g })}
                  />
                ))}
              </ul>
              <p className="tabular flex items-baseline justify-between border-t py-3 text-sm font-semibold">
                <span>Total</span>
                <span>
                  {formatINR(split.goals.reduce((s, g) => s + g.amount, 0))}
                </span>
              </p>
            </div>
          )}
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
      {sheet?.kind === "goal" && (
        <GoalAmountsSheet budget={budget} goal={sheet.goal} onClose={close} />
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
 * One goal in Save and invest: its name, need and total. With two or more
 * investments it folds open to show each one; with one (or none) there's
 * nothing more to see, so no arrow. Every amount is underlined: tap one to
 * edit all of the goal's amounts in one sheet.
 */
function GoalSplitRow({
  goal: g,
  onEdit,
}: {
  goal: SplitGoal;
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const holdings = g.leaves.filter((l) => l.holdingId);
  const folds = holdings.length > 1;
  const toggle = () => setOpen((o) => !o);
  const heading = (
    <>
      <GoalIcon type={g.type} tinted className="size-9 rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold">
          {g.name}
        </span>
        <span className="tabular block text-xs text-muted-foreground">
          Needs {formatINR(g.required)} a month
          {g.pinned ? " · Set by you" : ""}
        </span>
      </span>
    </>
  );
  return (
    <li className="py-1">
      <div className="flex items-center gap-3">
        {folds ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`split-${g.id}`}
            onClick={toggle}
            className="press flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2 text-left"
          >
            {heading}
          </button>
        ) : (
          <div className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2">
            {heading}
          </div>
        )}
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${g.name} amounts`}
          className={cn(
            "press tabular min-h-11 shrink-0 text-sm font-semibold",
            EDITABLE,
            g.amount < g.required && "text-warning",
          )}
        >
          {formatINR(g.amount)}
        </button>
        {folds ? (
          <button
            type="button"
            onClick={toggle}
            tabIndex={-1}
            aria-hidden
            className="press -mr-1 flex size-8 shrink-0 items-center justify-center"
          >
            <ChevronDown
              className={cn(
                "size-4 text-muted-foreground transition-transform",
                open && "rotate-180",
              )}
            />
          </button>
        ) : (
          // Keeps amounts lined up with goals that have the arrow.
          <span className="-mr-1 size-8 shrink-0" aria-hidden />
        )}
      </div>
      {folds && open && (
        <ul
          id={`split-${g.id}`}
          // pr-10: the arrow (size-8, -mr-1) plus the gap-3 before it, so
          // these amounts end where the goal's total does.
          className="expand-in divide-y pb-1 pl-12 pr-10 text-sm"
          aria-label={`${g.name} investments`}
        >
          {holdings.map((l) => (
            <li
              key={l.holdingId}
              className="flex items-center justify-between gap-3 py-1"
            >
              <span className="min-w-0 break-words">{l.name}</span>
              <button
                type="button"
                onClick={onEdit}
                aria-label={`Edit ${l.name} in ${g.name}`}
                className={cn("press tabular min-h-11 shrink-0", EDITABLE)}
              >
                {formatINR(l.amount)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Edit every amount under a goal at once. What you type stays put; the app
 * fills the other goals around it. "Let the app set this" hands them back.
 */
function GoalAmountsSheet({
  budget,
  goal: g,
  onClose,
}: {
  budget: SimpleBudget;
  goal: SplitGoal;
  onClose: () => void;
}) {
  const [values, setValues] = useState<(number | null)[]>(() =>
    g.leaves.map((l) => l.amount),
  );
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  const total = values.reduce<number>((s, n) => s + (n ?? 0), 0);
  const without = budget.lines.filter(
    (l) => l.goalId !== g.id || (!l.holdingId && !l.wholeGoal),
  );
  const single = g.leaves.length === 1;
  return (
    <Sheet title={g.name} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            persist({
              ...budget,
              lines: [
                ...without,
                ...g.leaves.map((l, i) => ({
                  id: `pin-${g.id}-${l.holdingId ?? ON_GOAL}`,
                  name: l.name.slice(0, 60),
                  amount: values[i] ?? 0,
                  goalId: g.id,
                  holdingId: l.holdingId,
                  ...(l.holdingId ? {} : { wholeGoal: true }),
                })),
              ],
            }),
          );
        }}
      >
        <p className="text-sm text-muted-foreground">
          Needs {formatINR(g.required)} a month. What you set stays put; the app
          fills the other goals around it.
        </p>
        {g.leaves.map((l, i) => (
          <Field
            key={l.holdingId ?? ON_GOAL}
            label={single && !l.holdingId ? "Amount a month" : l.name}
            htmlFor={`amt-${i}`}
          >
            <MoneyInput
              id={`amt-${i}`}
              value={values[i]}
              onChange={(n) =>
                setValues((v) => v.map((x, j) => (j === i ? n : x)))
              }
            />
          </Field>
        ))}
        {!single && (
          <p className="tabular flex justify-between text-sm font-semibold">
            <span>Total</span>
            <span>{formatINR(total)}</span>
          </p>
        )}
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {g.pinned && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() => run(() => persist({ ...budget, lines: without }))}
          >
            Let the app set this
          </Button>
        )}
      </form>
    </Sheet>
  );
}
