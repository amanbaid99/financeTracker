"use client";

import { Check, Pencil, Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { BillSheet, monthLabel, useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { SimpleCardSheet } from "@/components/simple-card-sheet";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useDayRefresh } from "@/components/use-day-refresh";
import { cardColor, cardFaceStyle } from "@/lib/card-colors";
import {
  cardsForMilestones,
  headlineMilestone,
  milestoneState,
  PERIOD_LABELS,
  type Bill,
  type Card,
  type MilestoneState,
  type Period,
} from "@/lib/cards";
import {
  deleteMilestone,
  saveBankSpent,
  saveMilestone,
} from "@/lib/cards-actions";
import { formatDate, formatINR } from "@/lib/format";
import { milestoneLabel } from "@/lib/milestone-label";
import { cn, EDITABLE } from "@/lib/utils";

const STATUS: Partial<
  Record<MilestoneState["status"], { label: string; cls: string }>
> = {
  on_pace: { label: "On pace", cls: "bg-success-soft text-success" },
  behind: { label: "Needs more", cls: "bg-warning-soft text-warning" },
  missed: { label: "Missed", cls: "bg-danger-soft text-danger" },
};

/**
 * One milestone: its name and status, what's left with the monthly spend
 * that reaches it in time, and a bar. Tap it to edit. When the card is
 * open, a line says which statements counted.
 */
function MilestoneRow({
  s,
  noCardYear,
  onEdit,
  showDetails = false,
}: {
  s: MilestoneState;
  showDetails?: boolean;
  noCardYear: boolean;
  onEdit: () => void;
}) {
  const tone =
    s.status === "achieved"
      ? "success"
      : s.status === "missed"
        ? "danger"
        : "primary";
  const pill = STATUS[s.status];
  const pace =
    s.neededPerMonth !== null && s.status !== "missed" && s.remaining > 0
      ? ` · about ${formatINR(s.neededPerMonth)} a month`
      : "";
  return (
    <li className="py-3">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit milestone ${s.name}`}
        className="press block w-full space-y-2 text-left"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0 break-words text-sm font-medium">
            {milestoneLabel(s)}
          </span>
          {showDetails && pill && (
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                pill.cls,
              )}
            >
              {pill.label}
            </span>
          )}
        </span>
        <span className="tabular flex items-baseline justify-between gap-3">
          <span className="text-base font-semibold">
            {formatINR(s.spentNow)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              of {formatINR(s.target)}
            </span>
          </span>
          <span className="text-xs font-medium text-primary">
            {Math.round(s.progress * 100)}%
          </span>
        </span>
        <Progress
          value={s.progress * 100}
          className="h-2"
          tone={tone}
          label={`${s.name} progress`}
        />
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
          <span
            className={cn(
              "tabular font-medium",
              s.status === "achieved"
                ? "text-success"
                : s.status === "missed"
                  ? "text-danger"
                  : "text-foreground",
            )}
          >
            {s.status === "achieved"
              ? `✓ Target of ${formatINR(s.target)} reached`
              : `${formatINR(s.remaining)} to go`}
          </span>
          {s.end && s.status !== "achieved" && (
            <span className="text-muted-foreground">
              {s.status === "missed" ? "Ended" : "By"} {formatDate(s.end)}
            </span>
          )}
        </span>
      </button>
      {showDetails && (
        <p className="tabular mt-1 text-xs text-muted-foreground">
          {formatINR(s.spentNow)} of {formatINR(s.target)} eligible spending
          {pace}
        </p>
      )}
      {showDetails && s.bank && (
        <p className="mt-1 text-xs text-muted-foreground">
          {formatINR(s.bank.amount)} from the bank on {formatDate(s.bank.on)}
          {s.bank.since > 0
            ? `, plus ${formatINR(s.bank.since)} spent since.`
            : "."}
        </p>
      )}
      {showDetails && !s.bank && (
        <p className="mt-1 text-xs text-muted-foreground">
          {s.billCount > 0
            ? `Counted from ${s.billCount === 1 ? "1 bill" : `${s.billCount} bills`}`
            : "No bills logged in this period yet"}
          {s.unbilled > 0 && s.emi > 0
            ? `, ${formatINR(s.unbilled)} unbilled and ${formatINR(s.emi)} in EMI purchases`
            : s.unbilled > 0
              ? ` and ${formatINR(s.unbilled)} unbilled`
              : s.emi > 0
                ? ` and ${formatINR(s.emi)} in EMI purchases`
                : ""}
          {s.period === "card_year" && noCardYear
            ? ". Using Jan to Dec; set the card year in Edit card."
            : "."}
        </p>
      )}
    </li>
  );
}

const PRESETS = [
  {
    name: "Annual fee waiver",
    period: "card_year" as Period,
    reward: "Annual fee waiver",
  },
  { name: "Milestone bonus", period: "card_year" as Period, reward: "" },
  {
    name: "Quarterly lounge unlock",
    period: "quarter" as Period,
    reward: "Lounge access next quarter",
  },
  { name: "Welcome bonus", period: "once" as Period, reward: "" },
];

function MilestoneSheet({
  cardId,
  milestone,
  onClose,
}: {
  cardId: string;
  milestone: MilestoneState | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(milestone?.name ?? "");
  const [target, setTarget] = useState<number | null>(
    milestone?.target ?? null,
  );
  const [period, setPeriod] = useState<Period>(
    milestone?.period ?? "card_year",
  );
  const [deadline, setDeadline] = useState(milestone?.deadline ?? "");
  const [reward, setReward] = useState(milestone?.reward ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, run, errorText } = useRun(onClose);

  return (
    <Sheet
      title={milestone ? "Edit milestone" : "Add a milestone"}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveMilestone({
              id: milestone?.id ?? null,
              cardId,
              name,
              target: target ?? 0,
              period,
              deadline: period === "once" ? deadline || null : null,
              reward: reward.trim() || null,
            }),
          );
        }}
      >
        {!milestone && (
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  setName(p.name);
                  setPeriod(p.period);
                  if (p.reward) setReward(p.reward);
                }}
                className="min-h-11 rounded-full border px-3 py-1 text-xs hover:border-primary hover:bg-primary-soft"
              >
                + {p.name}
              </button>
            ))}
          </div>
        )}
        <Field label="Milestone" htmlFor="m-name">
          <Input
            id="m-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Spend target" htmlFor="m-target">
            <MoneyInput
              id="m-target"
              value={target}
              onChange={setTarget}
              placeholder="e.g. 4,00,000"
              required
            />
          </Field>
          <Field label="Resets" htmlFor="m-period">
            <Select
              id="m-period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
            >
              {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABELS[p]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {period === "once" && (
          <Field label="Spend it by" htmlFor="m-deadline">
            <Input
              id="m-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
            />
          </Field>
        )}
        <Field label="What you get (optional)" htmlFor="m-reward">
          <Input
            id="m-reward"
            value={reward}
            onChange={(e) => setReward(e.target.value)}
            maxLength={120}
            placeholder="e.g. 10,000 bonus points"
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          Progress is counted from the bills you log for this card.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : milestone ? "Save milestone" : "Add milestone"}
        </Button>
        {milestone && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "ghost"}
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? run(() => deleteMilestone(milestone.id))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Tap again to delete" : "Delete milestone"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

type SheetState =
  | { kind: "card"; card: Card }
  | { kind: "milestone"; cardId: string; milestone: MilestoneState | null }
  | { kind: "bill"; card: Card; bill: Bill }
  | { kind: "bank"; card: Card }
  | null;

/** Past statements, newest first, to fix a typo. */
function Statements({
  card,
  onEdit,
}: {
  card: Card;
  onEdit: (b: Bill) => void;
}) {
  const ordered = [...card.bills].sort((x, y) =>
    y.month.localeCompare(x.month),
  );
  if (!ordered.length) return null;
  return (
    <details className="group border-t py-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium text-primary">
        Bills counted ({ordered.length})
        <span className="text-xs text-muted-foreground group-open:hidden">
          Show
        </span>
        <span className="hidden text-xs text-muted-foreground group-open:inline">
          Hide
        </span>
      </summary>
      <ul className="divide-y pb-2">
        {ordered.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              onClick={() => onEdit(b)}
              aria-label={`Edit ${monthLabel(b.month)} bill`}
              className="flex min-h-11 w-full items-baseline justify-between gap-2 py-2 text-left text-sm"
            >
              <span>
                {monthLabel(b.month)}
                {!b.paid && (
                  <span className="ml-2 text-xs text-warning">Unpaid</span>
                )}
              </span>
              <span className="tabular font-medium">{formatINR(b.amount)}</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Milestones for every card: a card face with the next one, then each
 * milestone with what's left, the pace and a bar. Spend comes from the bills
 * logged on the Cards page.
 */
export function CardMilestones({
  cards,
  today,
  single = false,
}: {
  cards: Card[];
  today: string;
  /** On a card's own page: just its milestone list, no page header or face. */
  single?: boolean;
}) {
  useDayRefresh(today);
  const [sheet, setSheet] = useState<SheetState>(null);
  const close = useCallback(() => setSheet(null), []);
  const ordered = cardsForMilestones(cards, today);
  const all = ordered.flatMap((c) =>
    c.milestones.map((m) => milestoneState(m, today, c)),
  );
  const reached = all.filter((s) => s.status === "achieved").length;

  const colorIndex = (c: Card) => cards.findIndex((x) => x.id === c.id);
  if (single) {
    const c = cards[0];
    const states = c.milestones
      .map((m) => milestoneState(m, today, c))
      .sort(
        (a, b) =>
          Number(a.status === "achieved") - Number(b.status === "achieved"),
      );
    return (
      <section aria-labelledby="ms-title" className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 id="ms-title" className="text-lg font-semibold">
            Milestones
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11"
            aria-label={`Add a ${c.label} milestone`}
            onClick={() =>
              setSheet({ kind: "milestone", cardId: c.id, milestone: null })
            }
          >
            <Plus className="size-4" aria-hidden />
            Add
          </Button>
        </div>
        <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
          {states.length > 0 ? (
            <ul className="divide-y">
              {states.map((st) => (
                <MilestoneRow
                  key={st.id}
                  s={st}
                  noCardYear={!c.yearStart}
                  showDetails
                  onEdit={() =>
                    setSheet({ kind: "milestone", cardId: c.id, milestone: st })
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">
              No milestones yet. Add one when your card offers a reward for
              spending.
            </p>
          )}
          {states.length > 0 && (
            <button
              type="button"
              onClick={() => setSheet({ kind: "bank", card: c })}
              className="press flex min-h-11 w-full items-center justify-between gap-3 border-t py-3 text-left text-sm"
            >
              <span className="min-w-0">
                <span className="block font-medium">
                  Spent so far, from the bank
                </span>
                <span className="block text-xs text-muted-foreground">
                  {c.bankSpent
                    ? `As on ${formatDate(c.bankSpent.on)}`
                    : "Type what your bank's app shows"}
                </span>
              </span>
              <span
                className={cn(
                  "tabular shrink-0 font-semibold",
                  c.bankSpent ? EDITABLE : "text-primary",
                )}
              >
                {c.bankSpent ? formatINR(c.bankSpent.amount) : "Add"}
              </span>
            </button>
          )}
        </div>
        {sheet?.kind === "bank" && (
          <BankSpentSheet card={sheet.card} today={today} onClose={close} />
        )}
        {sheet?.kind === "milestone" && (
          <MilestoneSheet
            cardId={sheet.cardId}
            milestone={sheet.milestone}
            onClose={close}
          />
        )}
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Card milestones
        </h1>
        <p className="text-sm text-muted-foreground">
          Counted from the bills you add on Status.
        </p>
      </header>

      {all.length > 0 && (
        <section
          aria-label="Milestones reached"
          className="hero-card rounded-[28px] p-5"
        >
          <p className="text-sm text-hero-muted">Reached</p>
          <p className="tabular mt-1 text-[2.5rem] font-semibold leading-none tracking-tight">
            {reached}
            <span className="ml-2 text-lg font-medium text-hero-muted">
              of {all.length}
            </span>
          </p>
          <div
            className="mt-4 h-2 overflow-hidden rounded-full bg-hero-chip"
            aria-hidden
          >
            <div
              className="h-full rounded-full bg-hero-accent"
              style={{ width: `${Math.max(2, (reached / all.length) * 100)}%` }}
            />
          </div>
        </section>
      )}

      {ordered.length === 0 && (
        <p className="rounded-3xl border bg-card p-6 text-center text-sm text-muted-foreground">
          Add a card on Status first.
        </p>
      )}

      {ordered.map((c) => {
        const states = c.milestones
          .map((m) => milestoneState(m, today, c))
          .sort(
            (a, b) =>
              Number(a.status === "achieved") - Number(b.status === "achieved"),
          );
        const next = headlineMilestone(states);
        const done =
          states.length > 0 && states.every((s) => s.status === "achieved");
        return (
          <article
            key={c.id}
            aria-label={`${c.label} milestones`}
            className="surface-card overflow-hidden rounded-3xl border border-border/60 bg-card"
          >
            <div
              className="space-y-3 p-4 text-white"
              style={cardFaceStyle(cardColor(c.color, colorIndex(c)))}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="min-w-0 break-words text-lg font-semibold leading-snug">
                  {c.label}
                </h2>
                <button
                  type="button"
                  aria-label={`Edit ${c.label}`}
                  onClick={() => setSheet({ kind: "card", card: c })}
                  className="press -mr-1 -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-current/10"
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
              </div>
              {done ? (
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <Check className="size-4" strokeWidth={2.5} aria-hidden />
                  {states.length === 1
                    ? "Milestone reached"
                    : `All ${states.length} reached`}
                </p>
              ) : next ? (
                <div className="space-y-1.5">
                  <p className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate opacity-80">
                      Next: {milestoneLabel(next)}
                    </span>
                    <span className="tabular font-semibold">
                      {Math.round(next.progress * 100)}%
                    </span>
                  </p>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-current/20">
                    <span
                      className="block h-full rounded-full bg-current"
                      style={{ width: `${Math.max(2, next.progress * 100)}%` }}
                    />
                  </span>
                </div>
              ) : (
                <p className="text-sm opacity-80">No milestones yet</p>
              )}
            </div>
            <div className="px-4">
              {states.length > 0 && (
                <ul className="divide-y">
                  {states.map((st) => (
                    <MilestoneRow
                      key={st.id}
                      s={st}
                      noCardYear={!c.yearStart}
                      showDetails
                      onEdit={() =>
                        setSheet({
                          kind: "milestone",
                          cardId: c.id,
                          milestone: st,
                        })
                      }
                    />
                  ))}
                </ul>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn(
                  "min-h-11 w-full",
                  states.length > 0 && "border-t",
                )}
                aria-label={`Add a ${c.label} milestone`}
                onClick={() =>
                  setSheet({ kind: "milestone", cardId: c.id, milestone: null })
                }
              >
                <Plus className="size-4" aria-hidden />
                Add a milestone
              </Button>
              <Statements
                card={c}
                onEdit={(b) => setSheet({ kind: "bill", card: c, bill: b })}
              />
            </div>
          </article>
        );
      })}

      {sheet?.kind === "card" && (
        <SimpleCardSheet
          card={sheet.card}
          index={colorIndex(sheet.card)}
          onClose={close}
          onSaved={() => {}}
        />
      )}
      {sheet?.kind === "milestone" && (
        <MilestoneSheet
          cardId={sheet.cardId}
          milestone={sheet.milestone}
          onClose={close}
        />
      )}
      {sheet?.kind === "bill" && (
        <BillSheet
          card={sheet.card}
          bill={sheet.bill}
          today={today}
          onClose={close}
        />
      )}
    </div>
  );
}

/** What the bank says you've spent this card year, and when you read it. */
function BankSpentSheet({
  card,
  today,
  onClose,
}: {
  card: Card;
  today: string;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(
    card.bankSpent?.amount ?? null,
  );
  const [on, setOn] = useState(card.bankSpent?.on ?? today);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Spent so far, from the bank" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveBankSpent({ cardId: card.id, amount: amount ?? 0, on }),
          );
        }}
      >
        <p className="text-sm text-muted-foreground">
          Milestones count from this, plus spends from alert emails after that
          day, instead of adding up your bills.
        </p>
        <Field label="Amount spent this card year" htmlFor="bank-spent">
          <MoneyInput
            id="bank-spent"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        <Field label="As on" htmlFor="bank-spent-on">
          <Input
            id="bank-spent-on"
            type="date"
            value={on}
            max={today}
            onChange={(e) => setOn(e.target.value)}
            required
          />
        </Field>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {card.bankSpent && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              run(() =>
                saveBankSpent({ cardId: card.id, amount: null, on: null }),
              )
            }
          >
            Count from my bills instead
          </Button>
        )}
      </form>
    </Sheet>
  );
}
