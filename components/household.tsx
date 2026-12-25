"use client";

import { ChevronLeft, ChevronRight, Plus, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { formatDate, formatINR, formatINRCompact } from "@/lib/format";
import {
  HOUSEHOLD_TYPES,
  KIND_LABEL,
  LOG_KINDS,
  UNSORTED,
  balanceAfter,
  balanceText,
  countsByDefault,
  hasType,
  householdMonths,
  householdTypes,
  momBalance,
  monthDetail,
  type LogKind,
  type HouseholdEntry,
  type HouseholdSummary,
  type TypeTotal,
} from "@/lib/household";
import {
  deleteHouseholdEntry,
  draftHouseholdEntries,
  saveHouseholdEntries,
  saveHouseholdEntry,
  saveOpening,
  setHouseholdCard,
} from "@/lib/household-actions";
import type { Draft } from "@/lib/household-ai";
import { cn } from "@/lib/utils";

/** What the Count with Mom switch means right now. */
function countsHint(balance: number) {
  return balance < 0
    ? "Comes off what you owe Mom."
    : "Mom owes you this. Take it off her monthly money.";
}

function TypePicker({
  types,
  value,
  onChange,
}: {
  types: string[];
  value: string;
  onChange: (t: string) => void;
}) {
  const [own, setOwn] = useState(value !== "" && !types.includes(value));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">What was it for?</legend>
      <div className="flex flex-wrap gap-2">
        {types.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={!own && value === t}
            className="min-h-11 rounded-full border px-4 text-sm aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            onClick={() => {
              setOwn(false);
              onChange(t);
            }}
          >
            {t}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={own}
          className="min-h-11 rounded-full border border-dashed px-4 text-sm aria-pressed:border-primary aria-pressed:text-primary"
          onClick={() => {
            setOwn(true);
            onChange("");
          }}
        >
          Your own
        </button>
      </div>
      {own && (
        <Input
          aria-label="Your own type"
          placeholder="For example, Groceries"
          value={value}
          maxLength={30}
          autoFocus
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </fieldset>
  );
}

function CountSwitch({
  on,
  onChange,
  balance,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  balance: number;
}) {
  return (
    <label className="flex min-h-11 items-start gap-3 rounded-2xl bg-muted p-3 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="block font-medium">Count with Mom</span>
        <span className="block text-xs text-muted-foreground">
          {on ? countsHint(balance) : "Only tracked as a household spend."}
        </span>
      </span>
    </label>
  );
}

/** One log: what kind, how much, when, its type and whether it counts with Mom. */
function EntryForm({
  entries,
  today,
  editing,
  preset,
  onDone,
}: {
  entries: HouseholdEntry[];
  today: string;
  editing?: HouseholdEntry;
  preset?: { kind: LogKind; amount: number };
  onDone: () => void;
}) {
  // Where things stand without the log being changed.
  const balance = momBalance(entries.filter((e) => e.id !== editing?.id));
  const types = householdTypes(entries);
  const [kind, setKind] = useState<LogKind>(
    (editing?.kind as LogKind | undefined) ?? preset?.kind ?? "spent",
  );
  const [amount, setAmount] = useState<number | null>(
    editing?.amount ?? preset?.amount ?? null,
  );
  const [date, setDate] = useState(editing?.date ?? today);
  const [type, setType] = useState(
    editing ? (editing.category ?? "") : HOUSEHOLD_TYPES[0],
  );
  const [note, setNote] = useState(editing?.note ?? "");
  const [counts, setCounts] = useState(
    editing?.counts ?? countsByDefault(balance),
  );
  const [confirm, setConfirm] = useState(false);
  const { pending, run, errorText } = useRun(onDone);
  const after = balanceAfter(balance, { kind, amount: amount ?? 0, counts });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          saveHouseholdEntry({
            id: editing?.id,
            kind,
            amount: amount ?? 0,
            date,
            category: hasType(kind) ? type.trim() || null : null,
            note: note.trim() || null,
            counts,
          }),
        );
      }}
    >
      <div
        role="radiogroup"
        aria-label="What happened"
        className="grid grid-cols-2 gap-2"
      >
        {LOG_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className="min-h-11 rounded-2xl border px-3 py-2 text-left text-sm aria-checked:border-primary aria-checked:bg-primary/10 aria-checked:font-medium"
            onClick={() => setKind(k)}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount" htmlFor="household-amount">
          <MoneyInput
            id="household-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        <Field label="Day" htmlFor="household-date">
          <Input
            id="household-date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
      </div>
      {hasType(kind) && (
        <TypePicker types={types} value={type} onChange={setType} />
      )}
      {kind === "spent" && (
        <CountSwitch on={counts} onChange={setCounts} balance={balance} />
      )}
      <Field label="Note (optional)" htmlFor="household-note">
        <Input
          id="household-note"
          value={note}
          maxLength={200}
          placeholder={hasType(kind) ? "For example, mixer" : ""}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {amount ? (
        <p className="tabular text-sm text-muted-foreground">
          After this: {balanceText(after)}
        </p>
      ) : null}
      {errorText}
      <Button
        type="submit"
        className="min-h-11 w-full"
        disabled={pending || !amount || (hasType(kind) && !type.trim())}
      >
        {pending ? "Saving…" : editing ? "Save changes" : "Save"}
      </Button>
      {editing && (
        <Button
          type="button"
          variant={confirm ? "destructive" : "dangerGhost"}
          className="min-h-11 w-full"
          disabled={pending}
          onClick={() =>
            confirm
              ? run(() => deleteHouseholdEntry(editing.id))
              : setConfirm(true)
          }
        >
          {confirm
            ? "Tap again to remove"
            : editing.cardTxnId
              ? "Not a home spend"
              : "Remove"}
        </Button>
      )}
    </form>
  );
}

type DraftRow = Draft & { key: number; counts: boolean };

/**
 * Quick add: type what happened, AI drafts the logs, you check each one and
 * save them together. Nothing is saved until Save all.
 */
function QuickAdd({
  entries,
  today,
  onDone,
}: {
  entries: HouseholdEntry[];
  today: string;
  onDone: () => void;
}) {
  const balance = momBalance(entries);
  const types = householdTypes(entries);
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState<DraftRow[] | null>(null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState("");
  const { pending, run, errorText } = useRun(onDone);
  const set = (key: number, change: Partial<DraftRow>) =>
    setRows((rs) => rs!.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const read = async () => {
    setReading(true);
    setReadError("");
    try {
      const res = await draftHouseholdEntries(text);
      if (!res.ok) setReadError(res.error);
      else
        setRows(
          res.drafts.map((d, i) => ({
            ...d,
            key: i,
            type: d.type ?? (hasType(d.kind) ? HOUSEHOLD_TYPES[0] : null),
            counts: countsByDefault(balance),
          })),
        );
    } catch {
      setReadError("Couldn't reach AI. Try again.");
    } finally {
      setReading(false);
    }
  };

  if (!rows)
    return (
      <div className="space-y-3">
        <Field label="What happened?" htmlFor="household-text">
          <textarea
            id="household-text"
            className="min-h-28 w-full rounded-xl border bg-card p-3 text-base"
            placeholder="Ordered a mixer 3200, Mom bought groceries 1500"
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          AI reads this and makes logs for you to check. Nothing is saved until
          you press Save all.
        </p>
        {readError && (
          <p role="alert" className="text-sm text-danger">
            {readError}
          </p>
        )}
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={reading || text.trim().length < 3}
          onClick={read}
        >
          <Sparkles className="size-4" aria-hidden />
          {reading ? "Reading…" : "Make logs"}
        </Button>
      </div>
    );

  const ok =
    rows.length > 0 &&
    rows.every((r) => r.amount > 0 && (!hasType(r.kind) || r.type?.trim()));
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Check each one, then save them together.
      </p>
      <Field label="Day for all" htmlFor="household-quick-date">
        <Input
          id="household-quick-date"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
        />
      </Field>
      <ul className="space-y-3" aria-label="Draft logs">
        {rows.map((r, i) => (
          <li key={r.key} className="space-y-2 rounded-2xl border p-3">
            <div className="flex items-center gap-2">
              <select
                aria-label={`Log ${i + 1} kind`}
                className="min-h-11 flex-1 rounded-xl border bg-card px-2 text-base"
                value={r.kind}
                onChange={(e) => {
                  const kind = e.target.value as LogKind;
                  set(r.key, {
                    kind,
                    type: hasType(kind) ? (r.type ?? HOUSEHOLD_TYPES[0]) : null,
                  });
                }}
              >
                {LOG_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Leave out log ${i + 1}`}
                onClick={() =>
                  setRows((rs) => rs!.filter((x) => x.key !== r.key))
                }
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <MoneyInput
                aria-label={`Log ${i + 1} amount`}
                value={r.amount}
                onChange={(v) => set(r.key, { amount: v ?? 0, check: false })}
              />
              {hasType(r.kind) ? (
                <Input
                  aria-label={`Log ${i + 1} type`}
                  list="household-types"
                  value={r.type ?? ""}
                  maxLength={30}
                  onChange={(e) => set(r.key, { type: e.target.value })}
                />
              ) : (
                <span />
              )}
            </div>
            <Input
              aria-label={`Log ${i + 1} note`}
              value={r.note ?? ""}
              maxLength={200}
              placeholder="Note"
              onChange={(e) => set(r.key, { note: e.target.value })}
            />
            {r.check && (
              <p className="text-xs text-warning">
                This amount isn&apos;t in what you typed. Check it.
              </p>
            )}
            {r.kind === "spent" && (
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5 accent-[var(--primary)]"
                  checked={r.counts}
                  onChange={(e) => set(r.key, { counts: e.target.checked })}
                />
                Count with Mom
              </label>
            )}
          </li>
        ))}
      </ul>
      <datalist id="household-types">
        {types.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      {errorText}
      <Button
        type="button"
        className="min-h-11 w-full"
        disabled={pending || !ok}
        onClick={() =>
          run(() =>
            saveHouseholdEntries(
              rows.map((r) => ({
                kind: r.kind,
                amount: r.amount,
                date,
                category: hasType(r.kind) ? r.type?.trim() || null : null,
                note: r.note?.trim() || null,
                counts: r.counts,
              })),
            ),
          )
        }
      >
        {pending
          ? "Saving…"
          : `Save all (${rows.length} ${rows.length === 1 ? "log" : "logs"})`}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 w-full"
        disabled={pending}
        onClick={() => setRows(null)}
      >
        Start again
      </Button>
    </div>
  );
}

function OpeningForm({
  entry,
  onDone,
}: {
  entry: HouseholdEntry;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(entry.amount);
  const { pending, run, errorText } = useRun(onDone);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveOpening(entry.id, amount ?? 0));
      }}
    >
      <Field label="Owed to Mom at the start" htmlFor="household-opening">
        <MoneyInput
          id="household-opening"
          value={amount}
          onChange={setAmount}
          required
        />
      </Field>
      {errorText}
      <Button
        type="submit"
        className="min-h-11 w-full"
        disabled={pending || !amount}
      >
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

type SheetState =
  | {
      mode: "log";
      editing?: HouseholdEntry;
      preset?: { kind: LogKind; amount: number };
    }
  | { mode: "quick" }
  | { mode: "opening"; entry: HouseholdEntry };

/** The Household sheet: one log, Quick add, or the opening amount. */
function HouseholdSheet({
  state,
  entries,
  today,
  onClose,
  pageLink,
  onQuick,
}: {
  state: SheetState;
  entries: HouseholdEntry[];
  today: string;
  onClose: () => void;
  pageLink?: boolean;
  onQuick: () => void;
}) {
  const title =
    state.mode === "quick"
      ? "Quick add"
      : state.mode === "opening"
        ? "Mom"
        : state.editing
          ? "Change log"
          : "Household";
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="space-y-4">
        {state.mode === "log" && (
          <>
            <EntryForm
              entries={entries}
              today={today}
              editing={state.editing}
              preset={state.preset}
              onDone={onClose}
            />
            {!state.editing && !state.preset && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full"
                onClick={onQuick}
              >
                <Sparkles className="size-4" aria-hidden />
                Type it instead
              </Button>
            )}
          </>
        )}
        {state.mode === "quick" && (
          <QuickAdd entries={entries} today={today} onDone={onClose} />
        )}
        {state.mode === "opening" && (
          <OpeningForm entry={state.entry} onDone={onClose} />
        )}
        {pageLink && (
          <Link
            href="/cards/household"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border text-sm font-medium"
            onClick={onClose}
          >
            See all household spends
          </Link>
        )}
      </div>
    </Sheet>
  );
}

/** Status: the Household row's Log, or Settle under Coming back to you. */
export function HouseholdLogButton({
  entries,
  today,
  settle,
}: {
  entries: HouseholdEntry[];
  today: string;
  /** Settle what Mom owes: opens with Took off her monthly money and the amount. */
  settle?: number;
}) {
  const [state, setState] = useState<SheetState | null>(null);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="min-h-10 shrink-0 text-primary"
        aria-label={settle ? "Settle with Mom" : "Log a household expense"}
        onClick={() =>
          setState({
            mode: "log",
            preset: settle ? { kind: "deducted", amount: settle } : undefined,
          })
        }
      >
        {settle ? "Settle" : "Log"}
      </Button>
      {state && (
        <HouseholdSheet
          state={state}
          entries={entries}
          today={today}
          pageLink={!settle}
          onClose={() => setState(null)}
          onQuick={() => setState({ mode: "quick" })}
        />
      )}
    </>
  );
}

function TypeRows({ rows }: { rows: TypeTotal[] }) {
  if (rows.length === 0)
    return <p className="text-sm text-muted-foreground">No spends logged.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.type} className="space-y-1">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span
              className={cn(
                "min-w-0 break-words font-medium",
                r.type === UNSORTED && "text-warning",
              )}
            >
              {r.type}
            </span>
            <span className="tabular shrink-0">
              {formatINR(r.amount)}{" "}
              <span className="text-xs text-muted-foreground">
                {Math.round(r.share * 100)}%
              </span>
            </span>
          </div>
          <Progress
            className="h-1.5"
            value={r.share * 100}
            tone="neutral"
            label={`${r.type} share`}
          />
        </li>
      ))}
    </ul>
  );
}

/** How a log reads in the list. */
function entryLine(e: HouseholdEntry) {
  if (e.kind === "spent" || e.kind === "mom_paid") {
    const who = e.cardTxnId
      ? "Home card"
      : e.kind === "mom_paid"
        ? "Mom paid"
        : "You paid";
    const solo = e.kind === "spent" && !e.counts ? ", not with Mom" : "";
    return {
      title: e.note ?? e.category ?? UNSORTED,
      // No type yet: shown in yellow before the rest (owner, 25 Dec 2026).
      unallocated: !e.category,
      detail: `${e.note && e.category ? `${e.category}, ` : ""}${who}${solo}`,
    };
  }
  return {
    title: KIND_LABEL[e.kind],
    unallocated: false,
    detail: e.note ?? "",
  };
}

/**
 * The Household page. On top: where you and Mom stand, this month's spends,
 * Log and Quick add. Then one month at a time (arrows, or tap a bar): spends
 * by type and every log.
 */
export function HouseholdView({
  entries,
  today,
  summary,
  homeCard,
}: {
  entries: HouseholdEntry[];
  today: string;
  summary: HouseholdSummary;
  /** The card kept for home spends, and the cards to pick from. */
  homeCard?: { cardId: string | null; cards: { id: string; label: string }[] };
}) {
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const balance = momBalance(entries);
  const months = householdMonths(entries, today);
  const [month, setMonth] = useState(months[0]);
  const at = Math.max(0, months.indexOf(month));
  const detail = monthDetail(entries, months[at]);
  const top = Math.max(1, ...summary.months.map((m) => m.amount));
  const opening = entries.find((e) => e.kind === "opening");

  return (
    // Phone: one column. Laptop: where you stand and the last 6 months on the
    // left, the month and its logs on the right.
    <div className="space-y-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[23rem_minmax(0,1fr)]">
      <section
        aria-label="You and Mom"
        className="surface-card space-y-4 rounded-3xl border border-border/60 bg-card p-4"
      >
        <div className="space-y-1">
          <p
            className={cn(
              "tabular text-2xl font-semibold tracking-tight",
              balance < 0 && "text-danger",
              balance > 0 && "text-success",
            )}
          >
            {balanceText(balance)}
          </p>
          <p className="text-sm text-muted-foreground">
            {balance < 0
              ? "What you log with Count with Mom comes off this."
              : balance > 0
                ? "Take it off her next monthly money, then press Settle."
                : "Nothing owed either way."}
          </p>
        </div>
        <div className="space-y-1 border-t pt-3">
          <p className="flex items-baseline justify-between gap-2 text-sm">
            <span>Spent this month</span>
            <span className="tabular font-semibold">
              {formatINR(summary.thisMonth)}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">{summary.note}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            className="min-h-11"
            onClick={() => setSheet({ mode: "log" })}
          >
            <Plus className="size-4" aria-hidden />
            Log
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setSheet({ mode: "quick" })}
          >
            <Sparkles className="size-4" aria-hidden />
            Quick add
          </Button>
          {balance > 0 && (
            <Button
              type="button"
              variant="outline"
              className="col-span-2 min-h-11"
              onClick={() =>
                setSheet({
                  mode: "log",
                  preset: { kind: "deducted", amount: balance },
                })
              }
            >
              Settle with Mom
            </Button>
          )}
        </div>
      </section>

      <section
        aria-label="Month"
        className="surface-card space-y-4 rounded-3xl border border-border/60 bg-card p-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Earlier month"
            disabled={at >= months.length - 1}
            onClick={() => setMonth(months[at + 1])}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <div className="text-center">
            <h2 className="text-base font-semibold">{detail.label}</h2>
            <p className="tabular text-sm text-muted-foreground">
              {formatINR(detail.total)} spent
              {detail.momPaid > 0
                ? `, ${formatINR(detail.momPaid)} by Mom`
                : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Later month"
            disabled={at <= 0}
            onClick={() => setMonth(months[at - 1])}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Button>
        </div>
        <TypeRows rows={detail.types} />
        {detail.entries.length > 0 && (
          <ul className="divide-y border-t" aria-label={`${detail.label} logs`}>
            {detail.entries.map((e) => {
              const line = entryLine(e);
              const out = e.kind === "to_mom" || e.kind === "deducted";
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    className="press flex min-h-11 w-full items-center gap-3 py-2 text-left"
                    aria-label={`Change ${line.title}, ${formatDate(e.date)}`}
                    onClick={() => setSheet({ mode: "log", editing: e })}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm">
                        {line.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {line.unallocated && (
                          <span className="font-medium text-warning">
                            {UNSORTED},{" "}
                          </span>
                        )}
                        {line.detail ? `${line.detail}, ` : ""}
                        {formatDate(e.date)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "tabular shrink-0 text-sm font-medium",
                        out && "text-muted-foreground",
                      )}
                    >
                      {formatINR(e.amount)}
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        aria-label="Last 6 months"
        className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4 lg:col-start-1 lg:row-start-2"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">Last 6 months</h2>
          {summary.average !== null && (
            <p className="tabular text-xs text-muted-foreground">
              Usual month {formatINR(summary.average)}
            </p>
          )}
        </div>
        <ol className="flex h-40 items-end gap-2">
          {summary.months.map((m) => (
            <li key={m.month} className="flex h-full flex-1">
              <button
                type="button"
                className="flex h-full w-full flex-col items-center justify-end gap-1"
                aria-label={`${m.label}: ${formatINR(m.amount)}`}
                aria-pressed={m.month === months[at]}
                disabled={!months.includes(m.month)}
                onClick={() => setMonth(m.month)}
              >
                <span className="tabular text-[10px] text-muted-foreground">
                  {m.amount > 0 ? formatINRCompact(m.amount) : ""}
                </span>
                {/* The bar's own space, so its height is a true share of the
                    tallest month (the labels don't squash it). */}
                <span className="flex min-h-0 w-full flex-1 items-end">
                  <span
                    className={cn(
                      "w-full rounded-t-md",
                      m.month === months[at]
                        ? "bg-primary"
                        : "bg-muted-foreground/40",
                    )}
                    style={{
                      height: `${Math.max(2, (m.amount / top) * 100)}%`,
                    }}
                  />
                </span>
                <span className="text-xs text-muted-foreground">{m.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="tabular text-xs text-muted-foreground">
          All time {formatINR(summary.total)} in {summary.count}{" "}
          {summary.count === 1 ? "spend" : "spends"}.
        </p>
        {opening && (
          <button
            type="button"
            className="press block min-h-11 text-left text-xs text-muted-foreground underline underline-offset-4"
            onClick={() => setSheet({ mode: "opening", entry: opening })}
          >
            Started with {formatINR(opening.amount)} owed to Mom on{" "}
            {formatDate(opening.date)}
          </button>
        )}
        {homeCard && homeCard.cards.length > 0 && (
          <HomeCardPicker homeCard={homeCard} />
        )}
      </section>

      {sheet && (
        <HouseholdSheet
          state={sheet}
          entries={entries}
          today={today}
          onClose={() => setSheet(null)}
          onQuick={() => setSheet({ mode: "quick" })}
        />
      )}
    </div>
  );
}

/**
 * The card kept for home spends (owner, 25 Dec 2026). Its spends from alert
 * emails show here by themselves, from the day it's picked, as Unallocated
 * until you give each a type.
 */
function HomeCardPicker({
  homeCard,
}: {
  homeCard: { cardId: string | null; cards: { id: string; label: string }[] };
}) {
  const { pending, run, errorText } = useRun();
  return (
    <div className="space-y-1 border-t pt-3">
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Home card</span>
        <select
          className="min-h-11 rounded-xl border bg-card px-2 text-base"
          value={homeCard.cardId ?? ""}
          disabled={pending}
          onChange={(e) => run(() => setHouseholdCard(e.target.value || null))}
        >
          <option value="">None</option>
          {homeCard.cards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs text-muted-foreground">
        {homeCard.cardId
          ? "Its spends show here by themselves and count with Mom. Give each a type."
          : "Pick the card you use for home spends, and they'll show here by themselves."}
      </p>
      {errorText}
    </div>
  );
}
