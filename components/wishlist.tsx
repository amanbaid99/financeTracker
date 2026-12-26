"use client";

import {
  Check,
  ChevronDown,
  Pencil,
  Star,
  ThumbsDown,
  ThumbsUp,
  Plus,
  ShoppingBag,
  Target,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatINR } from "@/lib/format";
import {
  daysWaited,
  goalFromWant,
  guessWantCategory,
  personalMonths,
  WANT_CATEGORIES,
  wantAdvice,
  type MindItem,
  type WantCategory,
} from "@/lib/mind";
import {
  addMindItem,
  addMindItemAgain,
  saveMindItem,
  setMindStatus,
  setMindWorth,
} from "@/lib/mind-actions";
import { cn } from "@/lib/utils";
import type { WishBucket, WishPlan, WishRow, WishTone } from "@/lib/wish-plan";
import { setMindReally, setWishlistPot } from "@/lib/wish-plan-actions";

/** A dot colour per want type. */
const CATEGORY_COLOUR: Record<WantCategory, string> = {
  gadget: "var(--series-1)",
  clothes: "var(--series-5)",
  home: "var(--series-3)",
  trip: "var(--series-4)",
  hobby: "var(--series-7)",
  other: "var(--series-8)",
};

const TONE: Record<WishTone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-foreground",
  plan: "text-signature-text",
};

/** "Rate it" shows two weeks after a buy (owner, 26 Dec 2026). */
export const RATE_AFTER_DAYS = 14;
const DAY = 86_400_000;
const rateOn = (doneOn: string) =>
  new Date(Date.parse(doneOn) + RATE_AFTER_DAYS * DAY)
    .toISOString()
    .slice(0, 10);
const shortDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/**
 * The Wishlist tab as a buying plan (owner, 26 Dec 2026): what's left of
 * Personal till salary and the Wishlist pot on top, your order of things
 * (goals, then wants), then every want in the month it fits, with a verdict
 * and, opened, what it costs you. All worked out in lib/wish-plan.ts.
 */
export function Wishlist({
  items,
  plan,
  pot,
  personal,
  today,
}: {
  items: MindItem[];
  plan: WishPlan;
  pot: { amount: number; balance: number; since: string | null };
  /** Personal a month, after the pot. */
  personal: number;
  today: string;
}) {
  const [sheet, setSheet] = useState<MindItem | "new" | "pot" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const past = items
    .filter((i) => i.kind === "want" && i.status !== "open")
    .toSorted((a, b) => (b.doneOn ?? "").localeCompare(a.doneOn ?? ""));
  const toRate = past.filter(
    (i) =>
      i.status === "handled" &&
      i.worth === null &&
      !!i.doneOn &&
      rateOn(i.doneOn) <= today,
  ).length;

  return (
    <main className="page-wide space-y-6">
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Wishlist
      </h1>

      {/* Phone: one column. Laptop: the money and your order on the left,
          the plan on the right. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <section
            aria-label="About your wishlist"
            className="hero-card space-y-4 rounded-[28px] p-6"
          >
            {/* Just what your wants are worth (owner, 26 Dec 2026): no
                Personal left here, so it isn't confused with Overall. */}
            <div>
              <p className="text-sm text-hero-muted">Your wants are worth</p>
              <p className="tabular mt-1 text-[2.25rem] font-semibold leading-tight tracking-tight">
                {formatINR(plan.total)}
              </p>
              <p className="tabular mt-1 text-sm text-hero-muted">
                {plan.count === 1 ? "1 want" : `${plan.count} wants`}
                {plan.unpriced > 0 && ` · ${plan.unpriced} without a price`}
              </p>
            </div>
            <div className="tabular flex items-center justify-between gap-3 border-t border-white/10 pt-3 text-sm">
              <p className="min-w-0">
                <span className="text-hero-muted">Wishlist pot </span>
                <span className="font-medium">
                  {pot.amount > 0
                    ? `${formatINR(pot.amount)} a month`
                    : "Not started"}
                </span>
                {pot.amount > 0 && (
                  <span className="block text-xs text-hero-muted">
                    {pot.balance > 0
                      ? `${formatINR(pot.balance)} in it`
                      : pot.balance < 0
                        ? `${formatINR(-pot.balance)} used ahead`
                        : "Fills from your next salary"}
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => setSheet("pot")}
                className="press min-h-11 shrink-0 text-xs text-hero-muted underline decoration-white/30 underline-offset-4"
              >
                {pot.amount > 0 ? "Change the pot" : "Start a pot"}
              </button>
            </div>
          </section>

          <Button
            type="button"
            className="min-h-12 w-full"
            onClick={() => setSheet("new")}
          >
            <Plus aria-hidden /> Add a want
          </Button>

          {plan.count === 0 && (
            <p className="surface-card rounded-3xl bg-card p-4 text-sm text-muted-foreground">
              Nothing on your wishlist yet. When you catch yourself wanting
              something, add it here and stop carrying it around.
            </p>
          )}

          {plan.count > 0 && (
            <section
              aria-labelledby="wish-order-h"
              className="surface-card space-y-3 rounded-3xl bg-card p-5"
            >
              <div>
                <h2
                  id="wish-order-h"
                  className="text-lg font-bold tracking-tight"
                >
                  Your order of things
                </h2>
                <p className="text-sm text-muted-foreground">
                  Goals first, then wants. Small wants ride along from the pot.
                </p>
              </div>
              <ol className="space-y-3">
                {plan.ladder.map((step, i) => (
                  <li key={step.title} className="flex gap-3">
                    <span
                      className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold"
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold">
                        {step.title}
                      </span>
                      <span className="tabular block text-xs text-muted-foreground">
                        {step.sub}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {past.length > 0 && (
            <details className="px-1 text-sm max-lg:order-last">
              <summary className="press min-h-11 cursor-pointer py-2 text-muted-foreground">
                Past wants ({past.length}){toRate > 0 && ` · ${toRate} to rate`}
              </summary>
              <ul className="divide-y">
                {past.map((item) => (
                  <PastRow key={item.id} item={item} today={today} />
                ))}
              </ul>
            </details>
          )}
        </div>

        {plan.buckets.length > 0 && (
          <div className="min-w-0 space-y-6">
            {plan.buckets.map((b) => (
              <Bucket
                key={b.key}
                bucket={b}
                open={open}
                onToggle={(id) => setOpen(open === id ? null : id)}
                onEdit={(item) => setSheet(item)}
              />
            ))}
          </div>
        )}
      </div>

      {sheet === "pot" ? (
        <PotSheet
          amount={pot.amount}
          personal={personal}
          suggestion={plan.suggestion}
          onClose={() => setSheet(null)}
        />
      ) : sheet ? (
        <WantSheet
          item={sheet === "new" ? null : sheet}
          items={items}
          today={today}
          personal={personal}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </main>
  );
}

function Bucket({
  bucket: b,
  open,
  onToggle,
  onEdit,
}: {
  bucket: WishBucket;
  open: string | null;
  onToggle: (id: string) => void;
  onEdit: (item: MindItem) => void;
}) {
  const id = `wish-${b.key}-h`;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 id={id} className="text-lg font-bold tracking-tight">
          {b.title}
        </h2>
        {b.note && (
          <span className="tabular text-xs text-muted-foreground">
            {b.note}
          </span>
        )}
      </div>
      {b.hint && (
        <p
          className={cn(
            "rounded-2xl px-3 py-2 text-sm",
            b.hintTone === "good"
              ? "bg-success-soft text-success"
              : "bg-warning-soft text-warning",
          )}
        >
          {b.hint}
        </p>
      )}
      <ul className="surface-card divide-y divide-border/60 overflow-hidden rounded-3xl bg-card">
        {b.rows.map((r) => (
          <WantRow
            key={r.item.id}
            row={r}
            open={open === r.item.id}
            onToggle={() => onToggle(r.item.id)}
            onEdit={() => onEdit(r.item)}
          />
        ))}
      </ul>
    </section>
  );
}

/** A want in the plan: its verdict closed, the working when opened. */
function WantRow({
  row,
  open,
  onToggle,
  onEdit,
}: {
  row: WishRow;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const { item } = row;
  const panel = `want-${item.id}`;
  const { pending, run, errorText } = useRun();
  return (
    <li className={cn(open && "bg-muted/40")}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={onToggle}
        className="press flex w-full items-center gap-3 px-4 py-3.5 text-left"
      >
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ background: CATEGORY_COLOUR[item.category] }}
          aria-hidden
        />
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="flex items-baseline justify-between gap-2">
            <span className="break-words text-base font-medium leading-snug">
              {item.text}
              {item.really && (
                <>
                  <Star
                    className="ml-1.5 inline size-3.5 -translate-y-px fill-current text-warning"
                    aria-hidden
                  />
                  <span className="sr-only"> (really want)</span>
                </>
              )}
              {item.timesAdded > 1 && (
                <span className="tabular ml-1.5 rounded-full bg-muted px-1.5 py-px align-[2px] text-[11px] font-semibold text-muted-foreground">
                  {item.timesAdded}×<span className="sr-only"> added</span>
                </span>
              )}
            </span>
            {item.price ? (
              <span className="tabular shrink-0 text-sm font-semibold">
                {formatINR(item.price)}
              </span>
            ) : null}
          </span>
          <span
            className={cn("tabular block text-xs font-medium", TONE[row.tone])}
          >
            {row.verdict}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {open && (
        <div id={panel} className="expand-in space-y-3 border-t px-4 pb-4 pt-3">
          {row.figures && (
            <dl
              role="group"
              aria-label={`What ${item.text} costs you`}
              className="tabular grid grid-cols-3 gap-2 rounded-2xl bg-muted/60 p-3"
            >
              {(
                [
                  ["Personal", row.figures.personal],
                  ["Work", row.figures.work],
                  ["Wanted for", row.figures.waited],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="truncate text-base font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <ul className="space-y-1.5 text-sm">
            {row.facts.map((f) => (
              <li key={f} className="tabular">
                {f}
              </li>
            ))}
          </ul>
          {row.ways && (
            <section aria-label="Ways to get there" className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ways to get there
              </h3>
              <ul className="space-y-2">
                {row.ways.map((w) => (
                  <li key={w.title} className="rounded-2xl bg-card p-3">
                    <p className="flex items-baseline justify-between gap-2 text-sm font-semibold">
                      <span>{w.title}</span>
                      <span className="tabular shrink-0">{w.when}</span>
                    </p>
                    <p className={cn("tabular mt-0.5 text-xs", TONE[w.tone])}>
                      {w.cost}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {errorText}
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              disabled={pending}
              aria-label={`Bought ${item.text}`}
              onClick={() =>
                run(() =>
                  setMindStatus({
                    id: item.id,
                    status: "handled",
                    paidFrom: row.source,
                  }),
                )
              }
            >
              <ShoppingBag aria-hidden /> Bought
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              aria-pressed={item.really}
              aria-label={`Really want ${item.text}`}
              onClick={() =>
                run(() => setMindReally({ id: item.id, really: !item.really }))
              }
            >
              <Star className={cn(item.really && "fill-current")} aria-hidden />
              {item.really ? "Really" : "Nice"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              aria-label={`Edit ${item.text}`}
              onClick={onEdit}
            >
              <Pencil aria-hidden /> Edit
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * Start, change or stop the Wishlist pot: a prefilled amount (the app's
 * suggestion, or the pot now), what Personal becomes, and Save.
 */
function PotSheet({
  amount,
  personal,
  suggestion,
  onClose,
}: {
  amount: number;
  personal: number;
  suggestion: { amount: number; basis: string };
  onClose: () => void;
}) {
  const [value, setValue] = useState<number | null>(
    amount > 0 ? amount : suggestion.amount,
  );
  const [stopping, setStopping] = useState(false);
  const { pending, run, errorText } = useRun(onClose);
  const after = personal + amount - (value ?? 0);
  return (
    <Sheet title="Wishlist pot" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => setWishlistPot({ amount: value ?? 0 }));
        }}
      >
        <p className="text-sm text-muted-foreground">
          One amount off Personal each month. It pays for your wants one at a
          time, in order, so each one gets a month.
        </p>
        <Field
          label="A month"
          htmlFor="pot-amount"
          hint={
            amount > 0
              ? undefined
              : `Suggested: ${formatINR(suggestion.amount)}. ${suggestion.basis}`
          }
        >
          <MoneyInput
            id="pot-amount"
            value={value}
            onChange={setValue}
            required
          />
        </Field>
        <p
          className={cn(
            "tabular rounded-2xl bg-muted/60 p-3 text-sm",
            after < 0 && "text-danger",
          )}
        >
          Personal becomes {after < 0 ? "−" : ""}
          {formatINR(Math.abs(after))} a month. It shows on Budget as a Wishlist
          pot line.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {amount > 0 && (
          <Button
            type="button"
            variant={stopping ? "destructive" : "ghost"}
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              stopping
                ? run(() => setWishlistPot({ amount: 0 }))
                : setStopping(true)
            }
          >
            {stopping ? "Tap again to stop the pot" : "Stop the pot"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

/**
 * A want that left the list. A bought one asks "Was it worth it?" two weeks
 * later, once you've lived with it (Rate it now before that).
 */
function PastRow({ item, today }: { item: MindItem; today: string }) {
  const { pending, run, errorText } = useRun();
  const [changing, setChanging] = useState(false);
  const bought = item.status === "handled";
  const due = !!item.doneOn && rateOn(item.doneOn) <= today;
  const askWorth = bought && ((item.worth === null && due) || changing);
  const label =
    item.status === "goal"
      ? "Made a goal"
      : item.status === "skipped"
        ? "Archived"
        : item.worth === true
          ? "Bought · worth it"
          : item.worth === false
            ? "Bought · not worth it"
            : due
              ? "Bought · was it worth it?"
              : `Bought · asks if it was worth it on ${shortDay(rateOn(item.doneOn!))}`;
  const rate = (worth: boolean) =>
    run(async () => {
      const res = await setMindWorth({ id: item.id, worth });
      if (res.ok) setChanging(false);
      return res;
    });
  return (
    <li className="space-y-2 py-2">
      <div className="flex items-center gap-3">
        {item.status === "goal" ? (
          <Target className="size-4 shrink-0 text-primary" aria-hidden />
        ) : item.status === "skipped" ? (
          <X className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <Check className="size-4 shrink-0 text-success" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-muted-foreground">
            {item.text}
          </span>
          {bought && !changing && (item.worth !== null || !due) ? (
            <button
              type="button"
              className="press text-xs text-muted-foreground underline underline-offset-2"
              aria-label={
                item.worth === null
                  ? `${label}. Rate ${item.text} now`
                  : `${label}. Change answer for ${item.text}`
              }
              onClick={() => setChanging(true)}
            >
              {label}
            </button>
          ) : (
            <span className="block text-xs text-muted-foreground">{label}</span>
          )}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          aria-label={`Put back: ${item.text}`}
          onClick={() =>
            run(() => setMindStatus({ id: item.id, status: "open" }))
          }
        >
          <Undo2 aria-hidden /> Put back
        </Button>
      </div>
      {askWorth && (
        <div
          role="group"
          aria-label={`Was ${item.text} worth it?`}
          className="grid grid-cols-2 gap-2 pl-7"
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => rate(true)}
          >
            <ThumbsUp aria-hidden /> Worth it
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => rate(false)}
          >
            <ThumbsDown aria-hidden /> Not worth it
          </Button>
        </div>
      )}
      {errorText}
    </li>
  );
}

function WantSheet({
  item,
  items,
  today,
  personal,
  onClose,
}: {
  item: MindItem | null;
  items: MindItem[];
  today: string;
  personal: number;
  onClose: () => void;
}) {
  const [text, setText] = useState(item?.text ?? "");
  // The type follows the name as you type ("guitar" is a hobby) until you
  // tap one yourself.
  const [picked, setPicked] = useState(!!item);
  const [price, setPrice] = useState<number | null>(item?.price ?? null);
  const [category, setCategory] = useState<WantCategory | null>(
    item?.category ?? null,
  );
  const [really, setReally] = useState(item?.really ?? false);
  const saved = useRun(onClose);
  const done = useRun(onClose);
  const pending = saved.pending || done.pending;
  const value = {
    text,
    kind: "want" as const,
    category: category ?? undefined,
    price: price && price > 0 ? price : null,
    fix: null,
    really,
  };
  const sizing = personalMonths(value.price, personal);
  // Past wants that match the name, to add again instead (owner).
  const q = text.trim().toLowerCase();
  const again =
    item || q.length < 2
      ? []
      : items
          .filter(
            (i) =>
              i.kind === "want" &&
              i.status !== "open" &&
              (i.text.toLowerCase().includes(q) ||
                q.includes(i.text.toLowerCase())),
          )
          .slice(0, 3);
  const advice = category
    ? wantAdvice(
        {
          category,
          price: value.price,
          days: item ? daysWaited(item, today) : 0,
        },
        items.filter((i) => i.id !== item?.id),
        personal,
      )
    : null;
  const chip = (on: boolean) =>
    cn(
      "press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
      on ? "bg-foreground text-background" : "bg-muted text-foreground",
    );

  return (
    <Sheet
      title={item ? "Edit want" : "Add to your wishlist"}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          saved.run(() =>
            item
              ? saveMindItem({ id: item.id, item: value })
              : addMindItem(value),
          );
        }}
      >
        <Field label="What do you want?" htmlFor="wish-text">
          <Input
            id="wish-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (!picked) setCategory(guessWantCategory(e.target.value));
            }}
            maxLength={200}
            placeholder="e.g. Electric guitar"
            required
          />
        </Field>
        {again.length > 0 && (
          <section aria-label="Added before" className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Added before? Add it again and it counts as wanted again.
            </p>
            <ul className="divide-y rounded-2xl bg-muted/60">
              {again.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      done.run(() => addMindItemAgain({ id: p.id }))
                    }
                    className="press flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm"
                    aria-label={`Add ${p.text} again`}
                  >
                    <span className="min-w-0">
                      <span className="block break-words font-medium">
                        {p.text}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {[
                          p.price ? formatINR(p.price) : null,
                          p.status === "skipped"
                            ? "Archived"
                            : p.status === "goal"
                              ? "Made a goal"
                              : "Bought",
                          p.timesAdded > 1 ? `added ${p.timesAdded}×` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-primary">
                      Add again
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Field
          label="Rough price"
          htmlFor="wish-price"
          hint={sizing ?? "A guess is fine. Without one it can't be planned."}
        >
          <MoneyInput id="wish-price" value={price} onChange={setPrice} />
        </Field>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            How much do you want it?
          </legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                [true, "Really want"],
                [false, "Nice to have"],
              ] as const
            ).map(([on, label]) => (
              <label key={label} className={chip(really === on)}>
                <input
                  type="radio"
                  name="wish-really"
                  checked={really === on}
                  onChange={() => setReally(on)}
                  className="sr-only"
                />
                {on && <Star className="size-4" aria-hidden />}
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">What kind of thing?</legend>
          <div className="flex flex-wrap gap-2">
            {WANT_CATEGORIES.map((c) => (
              <label key={c.id} className={chip(category === c.id)}>
                <input
                  type="radio"
                  name="wish-category"
                  value={c.id}
                  checked={category === c.id}
                  onChange={() => {
                    setCategory(c.id);
                    setPicked(true);
                  }}
                  className="sr-only"
                  required
                />
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: CATEGORY_COLOUR[c.id] }}
                  aria-hidden
                />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
        {advice && (
          <div
            role="note"
            aria-label="What your past buys say"
            className={cn(
              "space-y-1 rounded-2xl p-3 text-sm",
              advice.verdict === "yes"
                ? "bg-success-soft"
                : advice.verdict === "no"
                  ? "bg-danger-soft"
                  : "bg-muted",
            )}
          >
            <p className="font-medium">{advice.headline}</p>
            {advice.lines.map((line) => (
              <p key={line} className="text-muted-foreground">
                {line}
              </p>
            ))}
          </div>
        )}
        {saved.errorText}
        {done.errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {saved.pending ? "Saving…" : "Save"}
        </Button>
      </form>
      {item && (
        <div className="mt-6 space-y-2 border-t pt-4">
          <p className="text-sm font-medium">Done with it?</p>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={goalFromWant({ ...item, text, price: value.price })}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              <Target aria-hidden /> Make it a goal
            </Link>
            <Button
              type="button"
              variant="dangerGhost"
              className="min-h-11"
              disabled={pending}
              onClick={() =>
                done.run(() =>
                  setMindStatus({ id: item.id, status: "skipped" }),
                )
              }
            >
              {done.pending ? "Saving…" : "Archive"}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
