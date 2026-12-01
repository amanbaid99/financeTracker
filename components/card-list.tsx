"use client";

import { SimpleCardSheet } from "@/components/simple-card-sheet";
import { CardStrategy } from "@/components/card-strategy";
import { CardLounges } from "@/components/card-lounges";

import { Check, Compass, CreditCard, Pencil, Plus, Target } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { useDayRefresh } from "@/components/use-day-refresh";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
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
  deleteBill,
  deleteMilestone,
  saveBill,
  saveMilestone,
} from "@/lib/cards-actions";
import { milestoneLabel } from "@/lib/milestone-label";
import { formatDate, formatINR } from "@/lib/format";
import { clearParam } from "@/lib/clear-param";
import { useQuickAction } from "@/components/quick-add";
import { cn } from "@/lib/utils";
import { cardFace } from "@/lib/card-face";
import { cardSpendGuide } from "@/lib/card-strategy";

function useRun(onDone?: (id?: string) => void) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (
    fn: () => Promise<{ ok: boolean; error?: string; id?: string }>,
  ) =>
    start(async () => {
      setError("");
      try {
        const res = await fn();
        if (!res.ok) return setError(res.error ?? "Something went wrong");
        router.refresh();
        onDone?.(res.id);
      } catch {
        setError("Could not save. Check your connection and try again.");
      }
    });
  const errorText = error && (
    <p
      role="alert"
      className="rounded-lg bg-danger-soft p-2 text-sm text-danger"
    >
      {error}
    </p>
  );
  return { pending, run, errorText };
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const monthLabel = (iso: string) =>
  `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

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
  emi = 0,
  onEdit,
  showDetails = false,
}: {
  s: MilestoneState;
  showDetails?: boolean;
  noCardYear: boolean;
  /** Loan EMIs on the card, left out of each bill. */
  emi?: number;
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
      {showDetails && (
        <p className="mt-1 text-xs text-muted-foreground">
          {s.billCount > 0
            ? `Counted from ${s.billCount === 1 ? "1 bill" : `${s.billCount} bills`}`
            : "No bills logged in this period yet"}
          {emi > 0 && s.billCount > 0
            ? `, leaving out ${formatINR(emi)} of loan EMI a bill`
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

/** The month after the latest bill, or this month if that's in the future. */
function nextBillMonth(card: Card, today: string): string {
  const latest = card.bills[0]?.month;
  if (!latest) return today.slice(0, 7);
  const [y, m] = latest.split("-").map(Number);
  const next =
    m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return next > today.slice(0, 7) ? today.slice(0, 7) : next;
}

function BillSheet({
  card,
  bill,
  today,
  onClose,
  initialMonth,
}: {
  card: Card;
  bill: Bill | null;
  today: string;
  onClose: () => void;
  initialMonth?: string;
}) {
  const [month, setMonth] = useState(
    bill
      ? bill.month.slice(0, 7)
      : (initialMonth ?? nextBillMonth(card, today)),
  );
  const [amount, setAmount] = useState<number | null>(bill?.amount ?? null);
  const [note, setNote] = useState(bill?.note ?? "");
  const [more, setMore] = useState(Boolean(bill?.note));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, run, errorText } = useRun(onClose);

  return (
    <Sheet
      title={bill ? "Edit bill" : `Log a ${card.label} bill`}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveBill({
              id: bill?.id ?? null,
              cardId: card.id,
              month,
              amount: amount ?? 0,
              // Statements are logged for milestones only, never as money
              // owed, so they're always stored as settled.
              dueDate: null,
              paid: true,
              note: note.trim() || null,
            }),
          );
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Statement month" htmlFor="b-month">
            <Input
              id="b-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              required
            />
          </Field>
          <Field label="Bill amount" htmlFor="b-amount">
            <MoneyInput
              id="b-amount"
              value={amount}
              onChange={setAmount}
              placeholder="0"
              required
            />
          </Field>
        </div>
        {more ? (
          <>
            <Field label="Note (optional)" htmlFor="b-note">
              <Input
                id="b-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={120}
                placeholder="e.g. Flights for Goa"
              />
            </Field>
          </>
        ) : (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="min-h-11 px-0"
            onClick={() => setMore(true)}
          >
            Add a note
          </Button>
        )}
        <p className="text-xs text-muted-foreground">
          The statement counts toward this card&apos;s milestones. It isn&apos;t
          tracked as money you owe.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : bill ? "Save bill" : "Log bill"}
        </Button>
        {bill && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "ghost"}
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? run(() => deleteBill(bill.id))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Tap again to delete" : "Delete bill"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

function BillRow({ bill, onEdit }: { bill: Bill; onEdit: () => void }) {
  const name = monthLabel(bill.month);
  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${name} bill`}
        className="min-h-11 w-full py-2 text-left"
      >
        <p className="flex items-baseline justify-between gap-2 text-sm">
          <span>{name}</span>
          <span className="tabular font-medium">{formatINR(bill.amount)}</span>
        </p>
        {bill.note && (
          <p className="truncate text-xs text-muted-foreground">{bill.note}</p>
        )}
      </button>
    </li>
  );
}

function BillsSection({
  card,
  onEdit,
}: {
  card: Card;
  onEdit: (b: Bill) => void;
}) {
  const [all, setAll] = useState(false);
  const ordered = [...card.bills].sort((x, y) =>
    y.month.localeCompare(x.month),
  );
  const shown = all ? ordered : ordered.slice(0, 4);
  return (
    <section className="space-y-1" aria-label={`${card.label} bills`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Statements</h3>
      </div>
      {card.bills.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Log each statement and it counts toward your milestones.
        </p>
      ) : (
        <>
          <ul className="divide-y">
            {shown.map((b) => (
              <BillRow key={b.id} bill={b} onEdit={() => onEdit(b)} />
            ))}
          </ul>
          {ordered.length > 4 && (
            <button
              type="button"
              className="min-h-11 text-sm font-medium text-primary"
              onClick={() => setAll(!all)}
            >
              {all ? "Show fewer" : `Show all ${ordered.length}`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

type SheetState =
  | { kind: "card"; card: Card | null }
  | { kind: "milestone"; cardId: string; milestone: MilestoneState | null }
  | { kind: "bill"; card: Card; bill: Bill | null; month?: string }
  | { kind: "pick" }
  | null;

/** A round icon button with a label under it. */
function RoundAction({
  icon: Icon,
  label,
  onClick,
  "aria-label": ariaLabel,
}: {
  icon: typeof Plus;
  label: string;
  onClick: () => void;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="press flex min-h-11 flex-col items-center gap-1.5 text-xs font-medium"
    >
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      {label}
    </button>
  );
}

/** One card drawn as a card, in its bank's colour, with its next milestone. */
function CardFace({
  card,
  today,
  selected,
  onSelect,
}: {
  card: Card;
  today: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const states = card.milestones.map((m) => milestoneState(m, today, card));
  const reached = states.length > 0 && states.every((st) => st.status === "achieved");
  const next = headlineMilestone(states);
  const latest = [...card.bills].sort((x, y) => y.month.localeCompare(x.month))[0];
  return (
    <button
      type="button"
      aria-label={card.label}
      aria-pressed={selected}
      onClick={(e) => {
        onSelect();
        // Bring the tapped card fully into view, respecting the side gutter.
        e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
      }}
      className={cn(
        "press flex aspect-[1.7] w-full flex-col justify-between rounded-3xl p-4 text-left shadow-md transition",
        cardFace(card.label),
        selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "opacity-80",
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-words text-base font-semibold leading-snug">
          {card.label}
        </span>
        {reached ? (
          <Check className="size-5 shrink-0" strokeWidth={2.5} aria-hidden />
        ) : (
          <CreditCard className="size-5 shrink-0 opacity-70" aria-hidden />
        )}
      </span>
      <span className="block space-y-1.5">
        {next && !reached ? (
          <>
            <span className="flex items-baseline justify-between gap-2 text-xs">
              <span className="min-w-0 truncate opacity-80">{milestoneLabel(next)}</span>
              <span className="tabular font-semibold">{Math.round(next.progress * 100)}%</span>
            </span>
            <span className="block h-1.5 overflow-hidden rounded-full bg-current/20">
              <span
                className="block h-full rounded-full bg-current"
                style={{ width: `${Math.max(2, next.progress * 100)}%` }}
              />
            </span>
          </>
        ) : (
          <span className="block text-xs opacity-80">
            {reached ? "✓ All reached" : "No milestones yet"}
          </span>
        )}
        <span className="block text-xs opacity-70">
          {latest ? `Last statement: ${monthLabel(latest.month)}` : "No statements logged"}
        </span>
      </span>
    </button>
  );
}

export function CardList({
  cards,
  today,
  initialOpen = null,
  openCardId,
  onOpenChange,
  action = null,
}: {
  cards: Card[];
  today: string;
  initialOpen?: string | null;
  openCardId?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** From the + menu: "bill" logs a bill, "card" adds a card. */
  action?: string | null;
}) {
  useDayRefresh(today);
  const [localOpen, setLocalOpen] = useState<string | null>(initialOpen);
  const open = openCardId === undefined ? localOpen : openCardId;
  const setOpen = onOpenChange ?? setLocalOpen;
  const [sheet, setSheet] = useState<SheetState>(() => {
    if (action?.startsWith("bill:")) {
      const [, id, month] = action.split(":");
      const card = cards.find((c) => c.id === id);
      if (card && /^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? ""))
        return { kind: "bill", card, bill: null, month };
    }
    if (action === "card" || (action === "bill" && cards.length === 0))
      return { kind: "card", card: null };
    if (action === "bill")
      return cards.length === 1
        ? { kind: "bill", card: cards[0], bill: null }
        : { kind: "pick" };
    return null;
  });
  const close = useCallback(() => {
    setSheet(null);
    clearParam("do");
  }, []);
  useQuickAction(
    "card",
    useCallback(() => setSheet({ kind: "card", card: null }), []),
  );
  useQuickAction(
    "bill",
    useCallback(
      () =>
        setSheet(
          cards.length === 0
            ? { kind: "card", card: null }
            : cards.length === 1
              ? { kind: "bill", card: cards[0], bill: null }
              : { kind: "pick" },
        ),
      [cards],
    ),
  );

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Cards</h1>
        </div>
        {cards.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => setSheet({ kind: "card", card: null })}
          >
            <Plus className="size-4" />
            Add a card
          </Button>
        )}
      </header>
      {cards.length === 0 ? (
        <div className="space-y-2 rounded-2xl border bg-card p-6 text-center">
          <CreditCard className="mx-auto size-8 text-primary" aria-hidden />
          <p className="font-semibold">
            Track milestones, fee waivers and lounge visits
          </p>
          <p className="text-sm text-muted-foreground">
            Add a card, log its monthly bills, and see how close you are to fee
            waivers and bonus points.
          </p>
          <Button
            type="button"
            className="min-h-11 w-full"
            onClick={() => setSheet({ kind: "card", card: null })}
          >
            <Plus />
            Add a card
          </Button>
        </div>
      ) : (
        (() => {
          const ordered = cardsForMilestones(cards, today);
          const c = ordered.find((x) => x.id === open) ?? ordered[0];
          const states = c.milestones.map((m) => milestoneState(m, today, c));
          const allReached =
            states.length > 0 && states.every((st) => st.status === "achieved");
          const hasCheatSheet = cardSpendGuide(cards).some((g) => g.rows.length);
          return (
            <>
              {/* Your cards as cards: swipe and tap one to see it below. */}
              <ul
                aria-label="Your cards"
                className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {ordered.map((card) => (
                  <li
                    key={card.id}
                    data-card-id={card.id}
                    className={cn(
                      "shrink-0 snap-start",
                      ordered.length > 1 ? "w-[82%]" : "w-full",
                    )}
                  >
                    <CardFace
                      card={card}
                      today={today}
                      selected={card.id === c.id}
                      onSelect={() => setOpen(card.id)}
                    />
                  </li>
                ))}
              </ul>

              <section
                aria-label={`${c.label} details`}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-1">
                  <h2 className="break-words text-lg font-semibold">{c.label}</h2>
                  {allReached && (
                    <p className="text-xs font-medium text-success">
                      {states.length === 1
                        ? "Milestone reached"
                        : `All ${states.length} milestones reached`}
                    </p>
                  )}
                </div>
                <div
                  role="group"
                  aria-label="Card actions"
                  className="grid grid-cols-4 gap-2"
                >
                  <RoundAction
                    icon={Plus}
                    label="Log bill"
                    aria-label={`Log a ${c.label} bill`}
                    onClick={() => setSheet({ kind: "bill", card: c, bill: null })}
                  />
                  <RoundAction
                    icon={Target}
                    label="Milestone"
                    aria-label="Add milestone"
                    onClick={() =>
                      setSheet({ kind: "milestone", cardId: c.id, milestone: null })
                    }
                  />
                  <RoundAction
                    icon={Pencil}
                    label="Edit card"
                    onClick={() => setSheet({ kind: "card", card: c })}
                  />
                  {hasCheatSheet && (
                    <RoundAction
                      icon={Compass}
                      label="Cheat sheet"
                      onClick={() => {
                        const d = document.getElementById("card-cheat-sheet");
                        if (d instanceof HTMLDetailsElement) {
                          d.open = true;
                          d.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      }}
                    />
                  )}
                </div>

                <section
                  aria-label={`${c.label} milestones`}
                  className="surface-card rounded-3xl border border-border/60 bg-card px-4 py-1"
                >
                  {states.length > 0 ? (
                    <ul className="divide-y">
                      {[...states]
                        .sort(
                          (a, b) =>
                            Number(a.status === "achieved") -
                            Number(b.status === "achieved"),
                        )
                        .map((st) => (
                          <MilestoneRow
                            key={st.id}
                            s={st}
                            noCardYear={!c.yearStart}
                            emi={c.emiPerBill}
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
                  ) : (
                    <p className="py-3 text-sm text-muted-foreground">
                      No milestones yet. Add one to track a reward.
                    </p>
                  )}
                </section>

                <div className="surface-card space-y-4 rounded-3xl border border-border/60 bg-card px-4 pb-4 pt-2">
                  <BillsSection
                    card={c}
                    onEdit={(b) => setSheet({ kind: "bill", card: c, bill: b })}
                  />
                  <CardLounges card={c} today={today} />
                </div>
              </section>
            </>
          );
        })()
      )}

      <CardStrategy cards={cards} />

      {sheet?.kind === "card" && (
        <SimpleCardSheet
          card={sheet.card}
          onClose={close}
          onSaved={(id) => id && setOpen(id)}
        />
      )}
      {sheet?.kind === "milestone" && (
        <MilestoneSheet
          cardId={sheet.cardId}
          milestone={sheet.milestone}
          onClose={close}
        />
      )}
      {sheet?.kind === "pick" && (
        <Sheet title="Which card's bill?" onClose={close}>
          <ul className="space-y-2">
            {cards.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(c.id);
                    setSheet({ kind: "bill", card: c, bill: null });
                  }}
                  className="press flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:border-primary"
                >
                  <CreditCard className="size-5 text-primary" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{c.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.bills[0]
                        ? `Last bill: ${monthLabel(c.bills[0].month)}`
                        : "No bills yet"}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}

      {sheet?.kind === "bill" && (
        <BillSheet
          card={sheet.card}
          bill={sheet.bill}
          initialMonth={sheet.month}
          today={today}
          onClose={close}
        />
      )}
    </div>
  );
}
