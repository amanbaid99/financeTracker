"use client";

import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { monthLabel, useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { merchantLabel, type CashbackSpend } from "@/lib/card-alerts";
import {
  bucketFor,
  cashbackPreset,
  cashbackUse,
  daysLeft,
  MATCH_LABELS,
  monthRange,
  NO_CASHBACK,
  type BucketUse,
  type CashbackBucket,
} from "@/lib/card-cashback";
import { saveCashback, setSpendBucket } from "@/lib/cards-actions";
import { addMonths, todayIST } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const pctText = (bps: number) => `${(bps / 100).toLocaleString("en-IN")}%`;
const dayText = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");

/** A card's cashback caps for one calendar month. */
export function CardCashback({
  card,
  buckets,
  spends,
  month,
  thisMonth,
  today,
  ready,
}: {
  card: { id: string; label: string };
  /** Saved buckets, or null until set up. */
  buckets: CashbackBucket[] | null;
  spends: CashbackSpend[];
  /** "2026-12" */
  month: string;
  thisMonth: string;
  today: string;
  /** False until the cashback database update is in. */
  ready: boolean;
}) {
  const [setup, setSetup] = useState(false);
  const [moving, setMoving] = useState<CashbackSpend | null>(null);
  const { first, last, next } = monthRange(month);
  const current = month === thisMonth;
  const prev = addMonths(first, -1).slice(0, 7);
  const use = buckets ? cashbackUse(spends, buckets) : null;
  const earned = use?.buckets.reduce((t, b) => t + b.earned, 0) ?? 0;
  const spent = spends
    .filter((s) => s.kind === "spend")
    .reduce((t, s) => t + s.amount, 0);
  const left = daysLeft(today, month);
  const base = `/cards/${card.id}/cashback`;

  return (
    <div className="space-y-5">
      <header className="space-y-1 px-1 lg:px-0">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
            Cashback
          </h1>
          <nav aria-label="Month" className="flex items-center gap-1">
            <Link
              href={`${base}?m=${prev}`}
              aria-label="Previous month"
              className="press flex size-11 items-center justify-center rounded-full text-muted-foreground"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </Link>
            <span className="min-w-20 text-center text-sm font-medium">
              {monthLabel(first)}
            </span>
            {current ? (
              <span
                className="flex size-11 items-center justify-center text-muted-foreground opacity-50"
                aria-hidden
              >
                <ChevronRight className="size-5" />
              </span>
            ) : (
              <Link
                href={
                  next.slice(0, 7) === thisMonth
                    ? base
                    : `${base}?m=${next.slice(0, 7)}`
                }
                aria-label="Next month"
                className="press flex size-11 items-center justify-center rounded-full text-muted-foreground"
              >
                <ChevronRight className="size-5" aria-hidden />
              </Link>
            )}
          </nav>
        </div>
        <p className="text-sm text-muted-foreground">
          {card.label} · {dayText(first)} to {dayText(last)}
          {current &&
            `. ${left} ${left === 1 ? "day" : "days"} left, resets on ${dayText(next)}.`}
        </p>
      </header>

      {!ready ? (
        <p className="surface-card rounded-3xl border border-border/60 bg-card p-4 text-sm">
          Cashback needs a database update before it can work. Ask for the card
          cashback update to be applied.
        </p>
      ) : !buckets || !use ? (
        <section className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4">
          <p className="text-sm">
            Add this card&apos;s cashback rates and monthly caps to see how much
            room is left each month. It starts filled in from the bank&apos;s
            terms; check the numbers and press Save.
          </p>
          <Button className="min-h-11 w-full" onClick={() => setSetup(true)}>
            Set up cashback
          </Button>
        </section>
      ) : (
        // Phone: one column. Laptop: the caps on the left, the spends that
        // fill them on the right.
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-6 xl:grid-cols-[23rem_minmax(0,1fr)]">
          <div className="contents lg:flex lg:flex-col lg:gap-4">
            <section
              aria-label="Cashback summary"
              className="surface-card flex items-end justify-between gap-3 rounded-3xl border border-border/60 bg-card p-4"
            >
              <span>
                <span className="block text-xs text-muted-foreground">
                  Cashback {current ? "so far" : "earned"}
                </span>
                <span className="tabular block text-2xl font-semibold">
                  {formatINR(earned)}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-xs text-muted-foreground">
                  Spent on this card
                </span>
                <span className="tabular block text-sm font-medium">
                  {formatINR(spent)}
                </span>
              </span>
            </section>

            <ul className="space-y-3" aria-label="Cashback caps">
              {use.buckets.map((u) => (
                <BucketRow key={u.bucket.key} use={u} current={current} />
              ))}
            </ul>
            {use.none.count > 0 && (
              <p className="px-1 text-xs text-muted-foreground">
                {formatINR(use.none.spent)} in {use.none.count}{" "}
                {use.none.count === 1 ? "spend" : "spends"} earns no cashback.
              </p>
            )}

            <Button
              variant="outline"
              className="min-h-11 w-full max-lg:order-2"
              onClick={() => setSetup(true)}
            >
              Edit rates and caps
            </Button>
          </div>

          <section
            aria-labelledby="cb-spends"
            className="space-y-2 max-lg:order-1"
          >
            <h2
              id="cb-spends"
              className="px-1 text-lg font-bold tracking-tight"
            >
              Spends
            </h2>
            {spends.length === 0 ? (
              <p className="surface-card rounded-3xl border border-border/60 bg-card p-4 text-sm text-muted-foreground">
                No spends from alert emails{current ? " yet this month" : ""}.
              </p>
            ) : (
              <ul
                className="surface-card divide-y rounded-3xl border border-border/60 bg-card px-4"
                aria-label="Spends this month"
              >
                {spends.map((s) => (
                  <SpendRow
                    key={s.id}
                    spend={s}
                    buckets={buckets}
                    onMove={() => setMoving(s)}
                  />
                ))}
              </ul>
            )}
            <p className="px-1 text-xs text-muted-foreground">
              Only spends from alert emails count. Tap a spend to move it to
              another bucket. Cashback is an estimate: the bank works it out on
              its own.
            </p>
          </section>
        </div>
      )}

      {setup && (
        <SetupSheet
          cardId={card.id}
          initial={buckets ?? cashbackPreset(card.label)}
          onClose={() => setSetup(false)}
        />
      )}
      {moving && buckets && (
        <MoveSheet
          spend={moving}
          buckets={buckets}
          onClose={() => setMoving(null)}
        />
      )}
    </div>
  );
}

function BucketRow({ use: u, current }: { use: BucketUse; current: boolean }) {
  const b = u.bucket;
  const status = u.full
    ? current
      ? `Cap reached. Use another card for ${b.label.toLowerCase()} this month.`
      : "Cap reached."
    : current
      ? `${formatINR(u.roomLeft)} more still earns ${pctText(b.rateBps)}.`
      : `${formatINR(u.roomLeft)} of room was left.`;
  return (
    <li className="surface-card space-y-2 rounded-3xl border border-border/60 bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">
          {b.label}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            {pctText(b.rateBps)}
          </span>
        </h3>
        <span className="tabular text-sm font-semibold">
          {formatINR(u.earned)}{" "}
          <span className="font-normal text-muted-foreground">
            of {formatINR(b.cap)}
          </span>
        </span>
      </div>
      <Progress
        value={(u.earned / b.cap) * 100}
        tone={u.full ? "warning" : "primary"}
        label={`${b.label} cashback used`}
      />
      <p className="text-xs text-muted-foreground">
        {formatINR(u.spent)} spent of {formatINR(u.spendForCap)}
        {u.count > 0 && ` · ${u.count} ${u.count === 1 ? "spend" : "spends"}`}
      </p>
      <p className={cn("text-sm", u.full && "font-medium text-warning")}>
        {status}
      </p>
    </li>
  );
}

function SpendRow({
  spend: s,
  buckets,
  onMove,
}: {
  spend: CashbackSpend;
  buckets: CashbackBucket[];
  onMove: () => void;
}) {
  const key = bucketFor(s, buckets);
  const name =
    key === NO_CASHBACK
      ? "No cashback"
      : (buckets.find((b) => b.key === key)?.label ?? "No cashback");
  const credit = s.kind === "credit";
  const inner = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {merchantLabel(s.merchant)}
        </span>
        <span className="block text-xs text-muted-foreground">
          {dayText(todayIST(new Date(s.at)))}
          {credit ? " · Not a spend" : ` · ${name}`}
          {!credit && s.bucket && " (moved)"}
        </span>
      </span>
      <span className="tabular shrink-0 text-right font-semibold">
        {credit ? "−" : ""}
        {formatINR(s.amount)}
      </span>
    </>
  );
  return (
    <li>
      {credit ? (
        <div className="flex min-h-11 items-center gap-3 py-3 text-sm">
          {inner}
        </div>
      ) : (
        <button
          type="button"
          onClick={onMove}
          aria-label={`Move ${merchantLabel(s.merchant)} ${formatINR(s.amount)}, now ${name}`}
          className="press flex min-h-11 w-full items-center gap-3 py-3 text-left text-sm"
        >
          {inner}
        </button>
      )}
    </li>
  );
}

function MoveSheet({
  spend,
  buckets,
  onClose,
}: {
  spend: CashbackSpend;
  buckets: CashbackBucket[];
  onClose: () => void;
}) {
  const auto = bucketFor({ ...spend, bucket: null }, buckets);
  const [choice, setChoice] = useState<string>(spend.bucket ?? "");
  const { pending, run, errorText } = useRun(onClose);
  const autoName = buckets.find((b) => b.key === auto)?.label ?? "No cashback";
  const options: [string, string][] = [
    ["", `Sort by the card's rules (${autoName})`],
    ...buckets.map((b): [string, string] => [
      b.key,
      `${b.label}, ${pctText(b.rateBps)}`,
    ]),
    [NO_CASHBACK, "No cashback"],
  ];
  return (
    <Sheet
      title={`${merchantLabel(spend.merchant)}, ${formatINR(spend.amount)}`}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => setSpendBucket({ id: spend.id, bucket: choice || null }));
        }}
      >
        <fieldset className="space-y-1">
          <legend className="mb-2 text-sm font-medium">Counts as</legend>
          {options.map(([key, text]) => (
            <label
              key={key || "auto"}
              className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm"
            >
              <input
                type="radio"
                name="bucket"
                value={key}
                checked={choice === key}
                onChange={() => setChoice(key)}
                className="size-4"
              />
              {text}
            </label>
          ))}
        </fieldset>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}

type Draft = Omit<CashbackBucket, "rateBps" | "words"> & {
  rate: string;
  words: string;
};

const toDraft = (b: CashbackBucket): Draft => ({
  ...b,
  rate: String(b.rateBps / 100),
  words: b.words.join(", "),
});

function SetupSheet({
  cardId,
  initial,
  onClose,
}: {
  cardId: string;
  initial: CashbackBucket[];
  onClose: () => void;
}) {
  const [rows, setRows] = useState<Draft[]>(() => initial.map(toDraft));
  const [problem, setProblem] = useState("");
  const { pending, run, errorText } = useRun(onClose);
  const change = (i: number, patch: Partial<Draft>) =>
    setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const submit = () => {
    setProblem("");
    const buckets: CashbackBucket[] = [];
    for (const r of rows) {
      const rateBps = Math.round(Number(r.rate) * 100);
      if (!r.label.trim()) return setProblem("Give every bucket a name.");
      if (!(rateBps >= 1 && rateBps <= 10000))
        return setProblem(`Check the rate for ${r.label}.`);
      if (!(r.cap >= 1)) return setProblem(`Add the cap for ${r.label}.`);
      const words =
        r.match === "merchants"
          ? r.words
              .split(",")
              .map((w) => w.trim())
              .filter((w) => w.length >= 2)
          : [];
      if (r.match === "merchants" && words.length === 0)
        return setProblem(`Add merchant names for ${r.label}.`);
      buckets.push({
        key: r.key,
        label: r.label.trim(),
        rateBps,
        cap: Math.round(r.cap),
        match: r.match,
        words,
      });
    }
    if (buckets.filter((b) => b.match === "rest").length > 1)
      return setProblem("Only one bucket can be Everything else.");
    if (buckets.filter((b) => b.match === "upi").length > 1)
      return setProblem("Only one bucket can be UPI spends.");
    run(() => saveCashback({ cardId, buckets }));
  };

  return (
    <Sheet title="Cashback rates and caps" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="text-xs text-muted-foreground">
          The cap is the most cashback a month. A spend counts in the first
          bucket it fits: UPI spends, then merchant names, then everything else.
        </p>
        {rows.map((r, i) => (
          <fieldset
            key={r.key}
            className="space-y-3 rounded-2xl border border-border/60 p-3"
          >
            <legend className="sr-only">{r.label || "New bucket"}</legend>
            <div className="flex items-end gap-2">
              <Field label="Name" htmlFor={`cb-label-${i}`} className="flex-1">
                <Input
                  id={`cb-label-${i}`}
                  value={r.label}
                  maxLength={40}
                  onChange={(e) => change(i, { label: e.target.value })}
                />
              </Field>
              {rows.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0 text-muted-foreground"
                  aria-label={`Remove ${r.label || "bucket"}`}
                  onClick={() => setRows((x) => x.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Cashback %" htmlFor={`cb-rate-${i}`}>
                <Input
                  id={`cb-rate-${i}`}
                  inputMode="decimal"
                  value={r.rate}
                  onChange={(e) => change(i, { rate: e.target.value })}
                />
              </Field>
              <Field label="Max a month" htmlFor={`cb-cap-${i}`}>
                <MoneyInput
                  id={`cb-cap-${i}`}
                  value={r.cap}
                  onChange={(v) => change(i, { cap: v ?? 0 })}
                />
              </Field>
            </div>
            <Field label="Counts" htmlFor={`cb-match-${i}`}>
              <Select
                id={`cb-match-${i}`}
                value={r.match}
                onChange={(e) =>
                  change(i, { match: e.target.value as Draft["match"] })
                }
              >
                {Object.entries(MATCH_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            {r.match === "merchants" && (
              <Field
                label="Merchant names"
                htmlFor={`cb-words-${i}`}
                hint="Parts of the name in the bank's email, with commas."
              >
                <Input
                  id={`cb-words-${i}`}
                  value={r.words}
                  onChange={(e) => change(i, { words: e.target.value })}
                />
              </Field>
            )}
          </fieldset>
        ))}
        {rows.length < 8 && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            onClick={() =>
              setRows((x) => [
                ...x,
                {
                  key: `b${Date.now().toString(36)}`,
                  label: "",
                  rate: "1",
                  cap: 0,
                  match: "merchants",
                  words: "",
                },
              ])
            }
          >
            <Plus className="size-4" aria-hidden />
            Add a bucket
          </Button>
        )}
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
      </form>
    </Sheet>
  );
}
