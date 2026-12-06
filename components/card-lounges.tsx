"use client";

import { Armchair, ChevronRight, Plus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { Sheet } from "@/components/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/input";
import {
  KIND_LABEL,
  LOUNGE_KINDS,
  LOUNGE_PERIODS,
  loungesLeft,
  PER_LABEL,
  type LoungeKind,
  type LoungePer,
} from "@/lib/card-lounges";
import type { Card } from "@/lib/cards";
import {
  deleteLoungeVisit,
  logLounge,
  saveLoungeAllowances,
} from "@/lib/cards-actions";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const THIS: Record<LoungePer, string> = {
  month: "This month",
  quarter: "This quarter",
  year: "This year",
};

/** One line per lounge type: "3 of 4 left", the period, and a log button. */
function LeftRows({
  card,
  today,
  onLog,
}: {
  card: Card;
  today: string;
  onLog: (kind: LoungeKind) => void;
}) {
  const { rows } = loungesLeft(card, today);
  return (
    <ul className="divide-y">
      {rows.map((r) => (
        <li key={r.kind} className="flex items-center gap-3 py-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Armchair className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {KIND_LABEL[r.kind]}: {r.left} of {r.count} left
            </span>
            <span className="block text-xs text-muted-foreground">
              {THIS[r.per]}, {r.period.label}
            </span>
          </span>
          <Button
            size="sm"
            variant="outline"
            className="min-h-11 shrink-0"
            aria-label={`Log ${r.kind === "international" ? "an" : "a"} ${r.kind} lounge visit`}
            onClick={() => onLog(r.kind)}
          >
            <Plus className="size-4" aria-hidden />
            Visit
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** On the card page: what's left, a log button, and a link to the lounge page. */
export function LoungeSummary({ card, today }: { card: Card; today: string }) {
  const [log, setLog] = useState<LoungeKind | null>(null);
  const { status } = loungesLeft(card, today);
  if (status === "none") return null;
  const href = `/cards/${card.id}/lounges`;
  return (
    <section aria-labelledby="lounge-title" className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 id="lounge-title" className="text-lg font-semibold">
          Lounge visits
        </h2>
        {status === "set" && (
          <Link
            href={href}
            className={cn(
              buttonVariants({ size: "sm", variant: "ghost" }),
              "min-h-11",
            )}
          >
            History
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
        {status === "unset" ? (
          <Link
            href={href}
            className="press flex min-h-11 items-center gap-3 py-3 text-sm text-muted-foreground"
          >
            <Armchair className="size-5 shrink-0" aria-hidden />
            <span className="flex-1">
              Add your free lounge visits, domestic and international.
            </span>
            <ChevronRight className="size-4 shrink-0" aria-hidden />
          </Link>
        ) : (
          <LeftRows card={card} today={today} onLog={setLog} />
        )}
      </div>
      {log && (
        <VisitSheet
          card={card}
          kind={log}
          today={today}
          onClose={() => setLog(null)}
        />
      )}
    </section>
  );
}

/** The lounge page: free visits by type, what's left, and every visit logged. */
export function LoungePage({ card, today }: { card: Card; today: string }) {
  const [sheet, setSheet] = useState<
    { kind: "visit"; lounge: LoungeKind } | { kind: "allowances" } | null
  >(null);
  const close = () => setSheet(null);
  const { status, history } = loungesLeft(card, today);
  const { run, pending } = useRun();
  const firstKind =
    LOUNGE_KINDS.find((k) => card.loungeAllowances?.[k]) ?? "domestic";
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">
        Lounges · {card.label}
      </h1>

      <section aria-labelledby="free-title" className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 id="free-title" className="text-lg font-semibold">
            Free visits
          </h2>
          <Button
            size="sm"
            variant="ghost"
            className="min-h-11"
            aria-label="Edit free lounge visits"
            onClick={() => setSheet({ kind: "allowances" })}
          >
            Edit
          </Button>
        </div>
        <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
          {status === "set" ? (
            <LeftRows
              card={card}
              today={today}
              onLog={(lounge) => setSheet({ kind: "visit", lounge })}
            />
          ) : (
            <p className="py-4 text-sm text-muted-foreground">
              {status === "none"
                ? "No lounge access on this card."
                : "Add how many free visits you get, domestic and international, and how often they reset."}
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="history-title" className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 id="history-title" className="text-lg font-semibold">
            Visits
          </h2>
          <Button
            size="sm"
            variant="ghost"
            className="min-h-11"
            aria-label="Log a lounge visit"
            onClick={() => setSheet({ kind: "visit", lounge: firstKind })}
          >
            <Plus className="size-4" aria-hidden />
            Add
          </Button>
        </div>
        <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
          {history.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No visits logged yet.
            </p>
          ) : (
            <ul className="divide-y" aria-label="Lounge visits">
              {history.map((v) => (
                <li key={v.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {formatDate(v.date)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {KIND_LABEL[v.kind]}
                      {v.visits > 1 ? ` · ${v.visits} visits` : ""}
                    </span>
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="-mr-2 size-11 shrink-0 text-muted-foreground"
                    disabled={pending}
                    aria-label={`Remove visit on ${formatDate(v.date)}`}
                    onClick={() => run(() => deleteLoungeVisit(v.id))}
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {sheet?.kind === "visit" && (
        <VisitSheet
          card={card}
          kind={sheet.lounge}
          today={today}
          onClose={close}
        />
      )}
      {sheet?.kind === "allowances" && (
        <AllowancesSheet card={card} onClose={close} />
      )}
    </div>
  );
}

function VisitSheet({
  card,
  kind: initial,
  today,
  onClose,
}: {
  card: Card;
  kind: LoungeKind;
  today: string;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<LoungeKind>(initial);
  const [date, setDate] = useState(today);
  const [visits, setVisits] = useState("1");
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Log a lounge visit" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            logLounge({
              cardId: card.id,
              kind,
              date,
              visits: Number(visits) || 1,
            }),
          );
        }}
      >
        <div
          role="radiogroup"
          aria-label="Lounge type"
          className="grid grid-cols-2 gap-2"
        >
          {LOUNGE_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "min-h-11 rounded-lg border text-sm font-medium",
                kind === k
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-input bg-card",
              )}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="v-date">
            <Input
              id="v-date"
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Visits" htmlFor="v-count">
            <Input
              id="v-count"
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              value={visits}
              onChange={(e) => setVisits(e.target.value)}
              required
            />
          </Field>
        </div>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save visit"}
        </Button>
      </form>
    </Sheet>
  );
}

function AllowancesSheet({
  card,
  onClose,
}: {
  card: Card;
  onClose: () => void;
}) {
  const saved = card.loungeAllowances;
  const [none, setNone] = useState(
    saved != null && Object.keys(saved).length === 0,
  );
  const [count, setCount] = useState<Record<LoungeKind, string>>({
    domestic: saved?.domestic?.count.toString() ?? "",
    international: saved?.international?.count.toString() ?? "",
  });
  const [per, setPer] = useState<Record<LoungeKind, LoungePer>>({
    domestic: saved?.domestic?.per ?? "quarter",
    international: saved?.international?.per ?? "year",
  });
  const { pending, run, errorText } = useRun(onClose);
  const value = (k: LoungeKind) =>
    count[k] ? { count: Number(count[k]), per: per[k] } : null;
  return (
    <Sheet title="Free lounge visits" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveLoungeAllowances({
              cardId: card.id,
              none,
              domestic: none ? null : value("domestic"),
              international: none ? null : value("international"),
            }),
          );
        }}
      >
        <label className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={none}
            onChange={(e) => setNone(e.target.checked)}
          />
          <span>No lounge access on this card</span>
        </label>
        {!none &&
          LOUNGE_KINDS.map((k) => (
            <div key={k} className="grid grid-cols-2 gap-3">
              <Field label={`${KIND_LABEL[k]} visits`} htmlFor={`l-${k}`}>
                <Input
                  id={`l-${k}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  placeholder="None"
                  value={count[k]}
                  onChange={(e) => setCount({ ...count, [k]: e.target.value })}
                />
              </Field>
              <Field label="Resets" htmlFor={`l-${k}-per`}>
                <Select
                  id={`l-${k}-per`}
                  value={per[k]}
                  onChange={(e) =>
                    setPer({ ...per, [k]: e.target.value as LoungePer })
                  }
                >
                  {LOUNGE_PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {PER_LABEL[p]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          ))}
        {!none && (
          <p className="text-xs text-muted-foreground">
            Leave a type empty if the card doesn&apos;t give it. A year is your
            card year when its start is set in Edit card, else Jan to Dec.
          </p>
        )}
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}
