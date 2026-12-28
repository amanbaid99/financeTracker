"use client";

import { Plus } from "lucide-react";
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
  budgetShares,
  budgetView,
  LINE_KINDS,
  lineKind,
  saveItems,
  settle,
  type BudgetShare,
  type FixedLine,
  type LineKind,
  type SaveLine,
  type SimpleBudget,
} from "@/lib/simple-budget";
import type { BudgetHolding } from "@/lib/budget-migrate";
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
  | { kind: "item"; line: SaveLine | null }
  | { kind: "holding"; holding: BudgetHolding; line: SaveLine | null }
  | { kind: "personal" }
  | null;

/**
 * Budget, like the owner's sheet: salary, monthly lines, Personal (what you
 * set) and Save and invest (the rest). Save and invest is a list of items
 * you set by hand (owner, 28 Dec 2026), with no link to goals, investments
 * or loans.
 */
export function SimpleBudgetBoard({
  budget: given,
  ideaId,
  holdings = [],
}: {
  budget: SimpleBudget;
  /** Every holding on Net worth, shown always (owner, 28 Dec 2026). */
  holdings?: BudgetHolding[];
  /** Looking at a budget idea: edits save to it, not to the budget. */
  ideaId?: string;
}) {
  // Personal stays what you set; Save and invest takes the rest (settle).
  const budget = settle(given);
  // Only items are kept; older goal amounts were turned into items on read.
  const tidy = (b: SimpleBudget) =>
    settle({
      ...b,
      lines: b.lines.filter((l) => l.item),
      fundIds: [],
      emisByHand: true,
      itemsByHand: true,
    });
  const save: Saver = (b) =>
    ideaId
      ? saveBudgetIdea({ id: ideaId, budget: tidy(b) })
      : saveSimpleBudget(tidy(b));
  const [sheet, setSheet] = useState<SheetState>(null);
  const close = () => setSheet(null);
  const v = budgetView(budget);
  const items = saveItems(budget);
  const onHolding = new Map(
    items.items.flatMap((l) =>
      l.holdingId ? [[l.holdingId, l] as const] : [],
    ),
  );
  // Removed from Budget by you; new holdings show on their own.
  const hiddenIds = new Set(budget.hiddenHoldings ?? []);
  const removed = holdings.filter((h) => hiddenIds.has(h.id));
  const listed = holdings.filter((h) => !hiddenIds.has(h.id));
  const shownIds = new Set(listed.map((h) => h.id));
  const [showRemoved, setShowRemoved] = useState(false);
  const putBack = useContext(SaveTo);
  // Your own items: typed names (and amounts on a holding that's gone).
  const typed = items.items.filter(
    (l) => !l.holdingId || !shownIds.has(l.holdingId),
  );
  const share = (kind: string | undefined, amount: number) =>
    `${kind === "savings" ? "Savings" : "Investment"}${
      budget.save > 0 ? ` · ${Math.round((amount / budget.save) * 100)}%` : ""
    }`;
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
                amount={budget.salary}
                onEdit={() => setSheet({ kind: "salary" })}
                strong
              />
              {budget.fixed.map((f) => (
                <Row
                  key={f.id}
                  label={f.name}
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
            <h2 id="save-title" className="text-lg font-bold tracking-tight">
              Save and invest
            </h2>
            <span className="tabular text-sm text-muted-foreground">
              {formatINR(budget.save)} a month
            </span>
          </div>
          {items.given > 0 && <SaveKindsBar kinds={items} />}
          <div className="rounded-2xl border bg-card px-4 lg:rounded-3xl">
            {listed.length + typed.length === 0 ? (
              <p className="py-3 text-sm text-muted-foreground">
                Add where your Save and invest goes, like an index fund SIP or
                an RD.
              </p>
            ) : (
              <ul className="divide-y" aria-label="Save and invest items">
                {/* Every holding, even at ₹0 this month (owner, 28 Dec
                    2026), then your own items. Its share of Save and
                    invest after the type. */}
                {listed.map((h) => {
                  const line = onHolding.get(h.id) ?? null;
                  return (
                    <Row
                      key={h.id}
                      label={h.name}
                      detail={share(h.saveKind, line?.amount ?? 0)}
                      amount={line?.amount ?? 0}
                      onEdit={() =>
                        setSheet({ kind: "holding", holding: h, line })
                      }
                    />
                  );
                })}
                {typed.map((l) => (
                  <Row
                    key={l.id}
                    label={l.name}
                    detail={share(l.saveKind, l.amount)}
                    amount={l.amount}
                    onEdit={() => setSheet({ kind: "item", line: l })}
                  />
                ))}
              </ul>
            )}
            {/* Only when something's left, or over (owner, 28 Dec 2026). */}
            {items.left !== 0 && (
              <p
                className={cn(
                  "tabular flex items-baseline justify-between border-t py-3 text-sm font-semibold",
                  items.left < 0 && "text-danger",
                )}
              >
                <span>
                  {items.left < 0 ? "Over Save and invest" : "Unallocated"}
                </span>
                <span>{formatINR(Math.abs(items.left))}</span>
              </p>
            )}
            <AddRow
              text="Add an item"
              onClick={() => setSheet({ kind: "item", line: null })}
            />
            {removed.length > 0 && (
              <div className="border-t py-1">
                <button
                  type="button"
                  aria-expanded={showRemoved}
                  onClick={() => setShowRemoved((v) => !v)}
                  className="press flex min-h-11 w-full items-center justify-between text-sm text-muted-foreground"
                >
                  <span>Removed from Budget ({removed.length})</span>
                  <span aria-hidden>{showRemoved ? "Hide" : "Show"}</span>
                </button>
                {showRemoved && (
                  <ul className="divide-y" aria-label="Removed from Budget">
                    {removed.map((h) => (
                      <li
                        key={h.id}
                        className="flex min-h-11 items-center justify-between gap-3 text-sm"
                      >
                        <span className="min-w-0 break-words">{h.name}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="min-h-11 shrink-0"
                          aria-label={`Add back ${h.name}`}
                          onClick={() =>
                            putBack({
                              ...budget,
                              hiddenHoldings: (
                                budget.hiddenHoldings ?? []
                              ).filter((x) => x !== h.id),
                            })
                          }
                        >
                          Add back
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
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
      {sheet?.kind === "holding" && (
        <HoldingSheet
          budget={budget}
          holding={sheet.holding}
          line={sheet.line}
          left={items.left + (sheet.line?.amount ?? 0)}
          onClose={close}
        />
      )}
      {sheet?.kind === "item" && (
        <ItemSheet
          budget={budget}
          line={sheet.line}
          left={items.left + (sheet.line?.amount ?? 0)}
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
 * Savings against investments (owner, 28 Dec 2026): one bar with each
 * part's amount and share, by each item's type.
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

/**
 * What goes to one of your holdings a month: ₹0 means nothing this month.
 * Remove from Budget takes it off the list (it stays on Net worth).
 */
function HoldingSheet({
  budget,
  holding: h,
  line,
  left,
  onClose,
}: {
  budget: SimpleBudget;
  holding: BudgetHolding;
  line: SaveLine | null;
  left: number;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(line?.amount ?? null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  const id = line?.id ?? `item-${h.id}`;
  return (
    <Sheet title={h.name} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const others = budget.lines.filter(
            (l) => l.id !== id && l.holdingId !== h.id,
          );
          const n = amount ?? 0;
          run(() =>
            persist({
              ...budget,
              lines:
                n > 0
                  ? [
                      ...others,
                      {
                        id,
                        name: h.name,
                        amount: n,
                        goalId: null,
                        holdingId: h.id,
                        item: true,
                        saveKind: h.saveKind,
                      },
                    ]
                  : others,
            }),
          );
        }}
      >
        <Field label="Amount a month" htmlFor="h-amount">
          <MoneyInput id="h-amount" value={amount} onChange={setAmount} />
        </Field>
        <p
          className={cn(
            "tabular text-xs",
            (amount ?? 0) > left ? "text-warning" : "text-muted-foreground",
          )}
        >
          {(amount ?? 0) > left
            ? `That's more than the ${formatINR(Math.max(0, left))} unallocated.`
            : `${formatINR(left)} of Save and invest is unallocated. Leave it at ₹0 for nothing this month.`}
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          variant={confirmRemove ? "destructive" : "dangerGhost"}
          size="sm"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={() =>
            confirmRemove
              ? run(() =>
                  persist({
                    ...budget,
                    lines: budget.lines.filter(
                      (l) => l.id !== id && l.holdingId !== h.id,
                    ),
                    hiddenHoldings: [
                      ...new Set([...(budget.hiddenHoldings ?? []), h.id]),
                    ],
                  }),
                )
              : setConfirmRemove(true)
          }
        >
          {confirmRemove ? "Tap again to remove" : "Remove from Budget"}
        </Button>
        <p className="text-xs text-muted-foreground">
          It stays on Net worth. Add it back from Removed from Budget.
        </p>
      </form>
    </Sheet>
  );
}

/**
 * Add, edit or delete one Save and invest item: a name you type, what goes
 * to it a month, and whether it's savings or an investment.
 */
function ItemSheet({
  budget,
  line,
  left,
  onClose,
}: {
  budget: SimpleBudget;
  line: SaveLine | null;
  /** What's unallocated, counting this item's current amount. */
  left: number;
  onClose: () => void;
}) {
  const [name, setName] = useState(line?.name ?? "");
  const [amount, setAmount] = useState<number | null>(line?.amount ?? null);
  const [kind, setKind] = useState<"savings" | "investments">(
    line?.saveKind ?? "investments",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const persist = useContext(SaveTo);
  const { pending, run, errorText } = useRun(onClose);
  const others = budget.lines.filter((l) => l.id !== line?.id);
  return (
    <Sheet title={line ? `Edit ${line.name}` : "Add an item"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const next: SaveLine = {
            id: line?.id ?? newId("item"),
            name: name.trim(),
            amount: amount ?? 0,
            goalId: null,
            item: true,
            saveKind: kind,
          };
          run(() =>
            persist({
              ...budget,
              lines: line
                ? budget.lines.map((l) => (l.id === line.id ? next : l))
                : [...budget.lines, next],
            }),
          );
        }}
      >
        <Field label="Name" htmlFor="i-name">
          <Input
            id="i-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="e.g. Index fund SIP"
            required
          />
        </Field>
        <Field label="Amount a month" htmlFor="i-amount">
          <MoneyInput
            id="i-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Type</legend>
          <div
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
            role="radiogroup"
            aria-label="Type"
          >
            {(["investments", "savings"] as const).map((k) => (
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
                {k === "savings" ? "Savings" : "Investment"}
              </button>
            ))}
          </div>
        </fieldset>
        <p
          className={cn(
            "tabular text-xs",
            (amount ?? 0) > left ? "text-warning" : "text-muted-foreground",
          )}
        >
          {(amount ?? 0) > left
            ? `That's more than the ${formatINR(Math.max(0, left))} unallocated.`
            : `${formatINR(left)} of Save and invest is unallocated.`}
        </p>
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
                ? run(() => persist({ ...budget, lines: others }))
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
