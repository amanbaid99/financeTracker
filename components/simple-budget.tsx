"use client";

import { Plus } from "lucide-react";
import NextLink from "next/link";
import { GoalIcon } from "@/components/goal-icon";
import { createContext, useContext, useEffect, useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LineIcon } from "@/components/line-icon";
import { clearParam } from "@/lib/clear-param";
import { todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/format";
import { monthYear } from "@/lib/goal-summary";
import { saveBudgetIdea } from "@/lib/budget-idea-actions";
import { saveSimpleBudget } from "@/lib/simple-budget-actions";
import {
  budgetShares,
  budgetView,
  LINE_KINDS,
  lineKind,
  settle,
  type BudgetShare,
  type FixedLine,
  type LineKind,
  type SaveLine,
  type SimpleBudget,
} from "@/lib/simple-budget";
import {
  ON_GOAL,
  pinKey,
  saveKinds,
  splitSave,
  type SplitGoal,
  type SplitGoalInput,
} from "@/lib/save-split";
import { type LockStatus } from "@/lib/locked-sip";
import { cn, EDITABLE } from "@/lib/utils";

/** One word or two for a goal row on Budget (owner, 29 Dec 2026). */
const shortStatus = (st: LockStatus) =>
  st.kind === "ahead"
    ? "Ahead"
    : st.kind === "unset"
      ? "No SIP yet"
      : st.kind === "no-date"
        ? "No date"
        : st.text;

const TONE: Record<LockStatus["tone"], string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  muted: "text-muted-foreground",
};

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
  | { kind: "personal" }
  | { kind: "sip" }
  | { kind: "reset" }
  | null;

/**
 * Budget, like the owner's sheet: salary, fixed costs, EMIs from loans,
 * Personal (what you set) and Save and invest (the rest). Then Save and
 * invest split by goal, with the holdings under each (lib/save-split.ts).
 */
export function SimpleBudgetBoard({
  budget: given,
  goals,
  ideaId,
  openPersonal = false,
}: {
  budget: SimpleBudget;
  /** Goals in the Goals order, each with what it needs and its holdings. */
  goals: SplitGoalInput[];
  /** Looking at a budget idea: edits save to it, not to the budget. */
  ideaId?: string;
  /** Open the Personal sheet (`?do=personal`, from Spending). */
  openPersonal?: boolean;
}) {
  // Personal stays what you set; Save and invest takes the rest (settle).
  const budget = settle(given);
  // Only amounts you set on a holding are kept; older lines are dropped.
  const tidy = (b: SimpleBudget) =>
    settle({ ...b, lines: b.lines.filter((l) => l.holdingId || l.wholeGoal) });
  const save: Saver = (b) =>
    ideaId
      ? saveBudgetIdea({ id: ideaId, budget: tidy(b) })
      : saveSimpleBudget(tidy(b));
  const [sheet, setSheet] = useState<SheetState>(() =>
    openPersonal ? { kind: "personal" } : null,
  );
  useEffect(() => clearParam("do"), []);
  const close = () => setSheet(null);
  const v = budgetView(budget);
  const pins = new Map(
    budget.lines.flatMap((l) =>
      l.goalId && (l.holdingId || l.wholeGoal)
        ? [[pinKey(l.goalId, l.holdingId ?? ON_GOAL), l.amount] as const]
        : [],
    ),
  );
  // Automatic by urgency (owner, 29 Dec 2026: "no brainer"): each goal up
  // to what it needs, amounts you set stay, the rest to the last goal.
  const status = new Map(goals.map((g) => [g.id, g.status] as const));
  const split = {
    goals: splitSave(budget.save, goals, pins).goals.map((g) => ({
      ...g,
      status: status.get(g.id),
    })),
  };
  // What the app would put under a goal if you hadn't set amounts on it
  // (owner, 31 Dec 2026: one tap to use the recommended amount).
  const suggestedFor = (g: SplitGoal) => {
    const others = new Map(
      [...pins].filter(([k]) => !k.startsWith(`${g.id}:`)),
    );
    const auto = splitSave(budget.save, goals, others).goals.find(
      (x) => x.id === g.id,
    );
    return g.leaves.map(
      (l) => auto?.leaves.find((a) => a.holdingId === l.holdingId)?.amount ?? 0,
    );
  };
  const kinds = saveKinds(split.goals, goals);
  const pinnedCount = split.goals.filter((g) => g.pinned).length;
  const locked = split.goals.reduce((s, g) => s + g.amount, 0);
  // Costs, EMIs, Personal and your SIPs against the salary (owner, 29 Dec
  // 2026): when they add up to more, say so in red at the top.
  const overAllocated = Math.max(
    0,
    v.fixedTotal + v.emiTotal + (budget.personal ?? 0) + locked - budget.salary,
  );
  const over = v.personal < 0;
  const shares = budgetShares(budget);

  if (budget.salary <= 0 && sheet === null)
    return (
      <section className="space-y-3 rounded-2xl border bg-card p-4 lg:max-w-xl">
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
      {overAllocated > 0 && (
        <div
          role="alert"
          className="mb-4 rounded-2xl bg-danger-soft p-4 text-danger lg:max-w-xl"
        >
          <p className="tabular text-base font-semibold">
            Over-allocated by {formatINR(overAllocated)} a month
          </p>
          <p className="mt-1 text-sm">
            Your costs, Personal and SIPs add up to more than your salary. Lower
            one of them.
          </p>
        </div>
      )}
      {/* Phone: one column. Laptop: the summary across the top, then the
          month's lines beside where Save and invest goes, read left to right. */}
      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6 lg:gap-y-8 lg:space-y-0">
        <section
          aria-label="Personal"
          className="hero-card rounded-[28px] p-5 lg:col-span-2 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-center lg:gap-8 lg:p-7"
        >
          <div className="flex items-start justify-between gap-4 lg:block">
            <div className="min-w-0">
              <p className="text-sm text-hero-muted">Personal</p>
              <p
                className={cn(
                  "tabular mt-1 text-4xl font-semibold tracking-tight lg:text-5xl",
                  over ? "text-hero-negative" : "text-hero-positive",
                )}
              >
                {signed(v.personal)}
              </p>
              <p className="mt-1.5 text-sm text-hero-muted">
                {over
                  ? "Over your salary. Lower a cost or Save and invest."
                  : "Left for you each month"}
              </p>
              {/* Over it this month? See where it went first (owner, 30
                  Dec 2026). */}
              <NextLink
                href="/cards/spends"
                className="mt-2 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
              >
                See where it went
              </NextLink>
            </div>
            <div className="shrink-0 text-right lg:mt-4 lg:flex lg:items-baseline lg:gap-2">
              <p className="text-xs text-hero-muted lg:text-sm">Salary</p>
              <p className="tabular mt-0.5 text-base font-semibold lg:mt-0">
                {formatINR(budget.salary)}
              </p>
            </div>
          </div>
          <SplitBar shares={shares} />
        </section>
        <section aria-labelledby="month-title" className="space-y-2">
          <h2 id="month-title" className="text-lg font-bold tracking-tight">
            Each month
          </h2>
          <div className="rounded-2xl border bg-card px-4 lg:rounded-3xl">
            <ul className="divide-y" aria-label="Budget lines">
              <Row
                label="Salary"
                icon="salary"
                amount={budget.salary}
                onEdit={() => setSheet({ kind: "salary" })}
                strong
              />
              {budget.fixed.map((f) => (
                <Row
                  key={f.id}
                  label={f.name}
                  icon={lineKind(f)}
                  // Expenses is most lines: only other types say so.
                  detail={
                    lineKind(f) === "expense"
                      ? undefined
                      : SHARE[lineKind(f)].label
                  }
                  amount={f.amount}
                  onEdit={() => setSheet({ kind: "fixed", line: f })}
                />
              ))}
              <Row
                label="Save and invest"
                icon="invest"
                amount={budget.save}
                onEdit={() => setSheet({ kind: "save" })}
              />
              <Row
                label="Personal"
                icon="personal"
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
            <h2 id="save-title" className="text-lg font-bold tracking-tight">
              Save and invest
            </h2>
            <span className="tabular text-sm text-muted-foreground">
              {formatINR(budget.save)} a month
            </span>
          </div>
          {kinds.savings + kinds.investments > 0 && (
            <SaveKindsBar kinds={kinds} />
          )}
          {split.goals.length === 0 ? (
            <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
              Add a goal with a date to split Save and invest by goal.
            </p>
          ) : (
            <div className="rounded-2xl border bg-card px-4 lg:rounded-3xl">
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
                <span>{formatINR(locked)}</span>
              </p>
            </div>
          )}
          {/* Back to automatic (owner, 30 Dec 2026): try amounts, then undo
              them all at once. Only shows when you've set one. */}
          {pinnedCount > 0 && (
            <button
              type="button"
              onClick={() => setSheet({ kind: "reset" })}
              className="press flex min-h-11 w-full items-center justify-between gap-3 px-1 text-left text-xs text-muted-foreground"
            >
              <span>
                You set amounts on {pinnedCount}{" "}
                {pinnedCount === 1 ? "goal" : "goals"}
              </span>
              <span className="shrink-0 font-medium text-primary">
                Reset to automatic
              </span>
            </button>
          )}
          {/* One quiet line (owner, 29 Dec 2026: fewer numbers on Budget). */}
          <button
            type="button"
            onClick={() => setSheet({ kind: "sip" })}
            className="press flex min-h-11 w-full items-center justify-between gap-3 px-1 text-left text-xs text-muted-foreground"
          >
            <span>
              SIPs{" "}
              {budget.sipStart && budget.sipStart > todayIST()
                ? `start ${monthYear(budget.sipStart)}`
                : "running"}
            </span>
            <span className="shrink-0 font-medium text-primary">
              SIP settings
            </span>
          </button>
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
          kind={sheet.line ? lineKind(sheet.line) : "expense"}
          budget={budget}
          save={(b, l) =>
            l === null
              ? { ...b, fixed: b.fixed.filter((f) => f.id !== sheet.line!.id) }
              : sheet.line
                ? {
                    ...b,
                    fixed: b.fixed.map((f) =>
                      f.id === l.id
                        ? {
                            id: l.id,
                            name: l.name,
                            amount: l.amount,
                            kind: l.kind,
                          }
                        : f,
                    ),
                  }
                : {
                    ...b,
                    fixed: [
                      ...b.fixed,
                      {
                        id: newId("fixed"),
                        name: l.name,
                        amount: l.amount,
                        kind: l.kind,
                      },
                    ],
                  }
          }
          placeholder="e.g. Rent"
          onClose={close}
        />
      )}
      {sheet?.kind === "sip" && (
        <SipSettingsSheet budget={budget} onClose={close} />
      )}
      {sheet?.kind === "reset" && (
        <ResetSplitSheet budget={budget} onClose={close} />
      )}
      {sheet?.kind === "goal" && (
        <GoalAmountsSheet
          budget={budget}
          goal={sheet.goal}
          suggested={suggestedFor(sheet.goal)}
          onClose={close}
        />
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
  icon,
}: {
  label: string;
  detail?: string;
  amount: number;
  onEdit: () => void;
  strong?: boolean;
  danger?: boolean;
  /** The line's type, for its icon (owner, 29 Dec 2026). */
  icon?: LineKind | "salary" | "invest";
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        className="press flex min-h-11 w-full items-center gap-3 py-3 text-left"
      >
        {icon && <LineIcon name={label} kind={icon} />}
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

type KindLine = SaveLine & { kind?: LineKind };

function LineSheet({
  title,
  line,
  kind: givenKind,
  budget,
  goals,
  save,
  placeholder,
  onClose,
}: {
  title: string;
  line: SaveLine | null;
  /** Shown as a type picker when given (fixed lines). */
  kind?: LineKind;
  budget: SimpleBudget;
  /** Shown only for Save and invest lines. */
  goals?: Option[];
  /** The budget after this change; `null` deletes the line. */
  save: (b: SimpleBudget, l: KindLine | null) => SimpleBudget;
  placeholder: string;
  onClose: () => void;
}) {
  const [name, setName] = useState(line?.name ?? "");
  const [amount, setAmount] = useState<number | null>(line?.amount ?? null);
  const [goalId, setGoalId] = useState(line?.goalId ?? "");
  const [kind, setKind] = useState(givenKind);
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
                ...(kind ? { kind } : {}),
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
        {kind && (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Type</legend>
            <div
              className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
              role="radiogroup"
              aria-label="Type"
            >
              {LINE_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  onClick={() => setKind(k)}
                  className={cn(
                    "min-h-11 rounded-md px-2 text-sm",
                    kind === k
                      ? "bg-card font-medium shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {SHARE[k].label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Sets where it counts in the bar at the top.
            </p>
          </fieldset>
        )}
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
            variant={confirmDelete ? "destructive" : "dangerGhost"}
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
  expense: { label: "Expenses", bar: "bg-hero-muted/45" },
  emi: { label: "EMI", bar: "bg-hero-danger/75" },
  save: { label: "Save and invest", bar: "bg-hero-foreground/60" },
  personal: { label: "Personal", bar: "bg-hero-accent" },
} as const satisfies Record<LineKind, { label: string; bar: string }>;

/**
 * Where the salary goes, as one bar and four rows: expenses, EMIs, Save
 * and invest and Personal, each with its share. Lines count by their type.
 */
function SplitBar({ shares }: { shares: BudgetShare[] }) {
  const whole = Math.max(
    1,
    shares.reduce((s, x) => s + Math.max(0, x.amount), 0),
  );
  return (
    <div className="mt-5 border-t border-white/10 pt-4 lg:mt-0 lg:border-l lg:border-t-0 lg:py-2 lg:pl-8">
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
      <dl className="mt-4 space-y-2.5 lg:mt-5 xl:grid xl:grid-cols-2 xl:gap-x-10 xl:gap-y-3 xl:space-y-0">
        {shares.map((x) => (
          <div key={x.key} className="flex items-center gap-2.5 text-sm">
            <span
              className={cn("size-2 shrink-0 rounded-full", SHARE[x.key].bar)}
              aria-hidden
            />
            <dt className="min-w-0 flex-1 truncate text-hero-muted">
              {SHARE[x.key].label}
            </dt>
            <dd className="flex shrink-0 items-baseline gap-3">
              <span
                className={cn(
                  "tabular font-semibold",
                  x.amount < 0 && "text-hero-negative",
                )}
              >
                {signed(x.amount)}
              </span>
              <span className="tabular w-9 text-right text-xs text-hero-muted">
                {x.pct}%
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * One goal in Save and invest: its name, need and total. Tapping the name
 * folds it open to show each investment, even just one (no arrow, owner
 * 16 and 26 Dec 2026). Every amount is underlined and right-aligned: tap one
 * to edit all of the goal's amounts in one sheet.
 */
/**
 * Savings against investments (owner, 28 Dec 2026): one bar with each
 * part's amount and share. Savings: travel, emergency, bills, closing a
 * loan and bank money; investments: funds, ETFs, shares, PF, NPS, gold.
 */
function SaveKindsBar({
  kinds,
}: {
  kinds: { savings: number; investments: number; savingsPct: number };
}) {
  const investPct = 100 - kinds.savingsPct;
  return (
    <div
      role="group"
      aria-label="Savings and investments"
      className="space-y-2 rounded-2xl border bg-card p-4 lg:rounded-3xl"
    >
      <div
        className="flex h-2 overflow-hidden rounded-full bg-muted"
        aria-hidden
      >
        <span
          className="h-full bg-[var(--series-3)]"
          style={{ width: `${kinds.savingsPct}%` }}
        />
        <span
          className="h-full bg-[var(--series-1)]"
          style={{ width: `${investPct}%` }}
        />
      </div>
      <dl className="tabular grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className="size-2 rounded-full bg-[var(--series-3)]"
              aria-hidden
            />
            Savings
          </dt>
          <dd className="font-semibold">
            {kinds.savingsPct}%{" "}
            <span className="font-normal text-muted-foreground">
              ({formatINR(kinds.savings)})
            </span>
          </dd>
        </div>
        <div className="text-right">
          <dt className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
            <span
              className="size-2 rounded-full bg-[var(--series-1)]"
              aria-hidden
            />
            Investments
          </dt>
          <dd className="font-semibold">
            {investPct}%{" "}
            <span className="font-normal text-muted-foreground">
              ({formatINR(kinds.investments)})
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

function GoalSplitRow({
  goal: g,
  onEdit,
}: {
  goal: SplitGoal;
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const holdings = g.leaves.filter((l) => l.holdingId);
  // Every goal opens (owner, 26 Dec 2026): even with one investment, you
  // see where its money goes.
  const folds = true;
  const toggle = () => setOpen((o) => !o);
  const heading = (
    <>
      <GoalIcon type={g.type} tinted className="size-9 rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold">
          {g.name}
        </span>
        {g.status ? (
          <span className="tabular block text-xs">
            <span className={cn("font-medium", TONE[g.status.tone])}>
              {shortStatus(g.status)}
            </span>
            {(g.status.kind === "behind" || g.status.kind === "change") &&
              g.status.needed !== null && (
                <span className="text-muted-foreground">
                  {" "}
                  · needs {formatINR(g.status.needed)}
                </span>
              )}
          </span>
        ) : (
          <span className="tabular block text-xs text-muted-foreground">
            Your SIP
          </span>
        )}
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
          )}
        >
          {formatINR(g.amount)}
        </button>
      </div>
      {folds && open && (
        <ul
          id={`split-${g.id}`}
          // No right padding: these amounts end where the goal's total does.
          className="expand-in divide-y pb-1 pl-12 text-sm"
          aria-label={`${g.name} investments`}
        >
          {holdings.length === 0 && g.outside.length === 0 && (
            <li className="py-2 text-xs text-muted-foreground">
              {g.type === "loan"
                ? "Set aside to close this loan by its date. Log payments on it under What you owe on Goals."
                : "No investment linked yet. Link one to this goal on Goals."}
            </li>
          )}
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
          {g.outside.map((o) => (
            <li
              key={o.id}
              className="flex items-center justify-between gap-3 py-2 text-muted-foreground"
            >
              <span className="min-w-0 break-words">{o.name}</span>
              <span className="tabular shrink-0 text-xs">{o.note}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Lock a goal's SIP: every amount under it at once. It stays the same until
 * you change it. "Use recommended" fills in what the app would give it.
 */
function GoalAmountsSheet({
  budget,
  goal: g,
  suggested,
  onClose,
}: {
  budget: SimpleBudget;
  goal: SplitGoal;
  /** What the app recommends for each amount, in the goal's order. */
  suggested: number[];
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
  const suggestedTotal = suggested.reduce((t, n) => t + n, 0);
  const same = suggested.every((n, i) => n === (values[i] ?? 0));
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
          The app sets this from what the goal needs and how soon. Type an
          amount to keep it fixed; the app fills the other goals around it.
        </p>
        {g.status && (
          <p className="tabular text-sm">
            <span className={cn("font-medium", TONE[g.status.tone])}>
              {g.status.text}
            </span>
            {g.status.needed !== null && g.status.needed > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · needs {formatINR(g.status.needed)} a month now
              </span>
            )}
          </p>
        )}
        {/* Fills the amounts in; you still press Save. */}
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          disabled={pending || same}
          onClick={() => setValues(suggested)}
        >
          Use recommended: {formatINR(suggestedTotal)} a month
        </Button>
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

/**
 * Clear every amount you set under Save and invest (owner, 30 Dec 2026), so
 * the app splits it by urgency again. Save and invest itself, Personal and
 * SIP settings stay as they are.
 */
function ResetSplitSheet({
  budget,
  onClose,
}: {
  budget: SimpleBudget;
  onClose: () => void;
}) {
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Reset to automatic" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          This clears every amount you set on a goal or a holding. The app then
          splits Save and invest by what each goal needs and how soon.
        </p>
        <p className="text-sm text-muted-foreground">
          Save and invest stays at {formatINR(budget.save)} a month.
        </p>
        {errorText}
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={() =>
            run(() =>
              persist({
                ...budget,
                lines: budget.lines.filter((l) => !l.holdingId && !l.wholeGoal),
              }),
            )
          }
        >
          {pending ? "Resetting…" : "Reset"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={onClose}
        >
          Keep my amounts
        </Button>
      </div>
    </Sheet>
  );
}

/**
 * When your SIPs start (owner, 29 Dec 2026). Until then, what each goal
 * needs a month counts your SIPs from that date.
 */
function SipSettingsSheet({
  budget,
  onClose,
}: {
  budget: SimpleBudget;
  onClose: () => void;
}) {
  const [date, setDate] = useState(budget.sipStart ?? "");
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="SIP settings" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const rest = { ...budget };
          delete rest.sipStart;
          run(() => persist(date ? { ...rest, sipStart: date } : rest));
        }}
      >
        <Field label="First SIP date" htmlFor="sip-start">
          <Input
            id="sip-start"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          Leave it empty if your SIPs are already running. Until this date, what
          each goal needs counts your SIPs from then.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}
