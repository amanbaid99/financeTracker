"use client";

import {
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { merchantLabel } from "@/lib/card-alerts";
import { formatDate, formatINR } from "@/lib/format";
import { setSpendCategory } from "@/lib/spending-actions";
import {
  CATEGORIES,
  CATEGORY_KIND,
  CATEGORY_LABEL,
  monthLabel,
  type Category,
  type MonthSpending,
  type PersonalCheck,
  type Slice,
  type SpendItem,
  weekRange,
} from "@/lib/spending";
import { cn } from "@/lib/utils";

const SERIES = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);
// Each category keeps its colour from month to month. Paid to people and
// Others are greys: they're not sorted yet.
const CATEGORY_COLOR: Record<Category, string> = {
  food: SERIES[0],
  groceries: SERIES[1],
  shopping: SERIES[2],
  daily_travel: SERIES[3],
  travel: SERIES[4],
  bills: SERIES[5],
  fun: SERIES[6],
  health: SERIES[7],
  people: "color-mix(in srgb, var(--foreground) 70%, transparent)",
  others: "color-mix(in srgb, var(--muted-foreground) 75%, transparent)",
  not_personal: "color-mix(in srgb, var(--muted-foreground) 40%, transparent)",
};

const KIND_LABEL = {
  want: "Can cut",
  need: "Need",
  unsure: "Not sorted",
  skip: "Left out",
} as const;

const TONE = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
} as const;

const HOW: Record<SpendItem["how"], string | null> = {
  spend: "you set this one",
  payee: "your category for this payee",
  guess: "guessed",
  self: "to your own account",
  words: null,
  none: null,
};

type Row = Slice & { color: string };

/**
 * Spending (back 30 Dec 2026): the month with arrows, how it went against
 * Personal from Budget, then By category or By card as bars. Every spend
 * can be moved to another category, for just itself or every spend from
 * the same payee.
 */
export function SpendingView({
  months,
  month,
  spending,
  note,
  check,
  running = false,
  range = null,
  today,
  cardColors,
}: {
  /** This month, then months with spends, newest first. */
  months: string[];
  month: string;
  spending: MonthSpending;
  /** A line under the total, for picked dates. */
  note: string | null;
  /** The month against Personal, or null for picked dates or no salary. */
  check: PersonalCheck | null;
  /** The month isn't over yet. */
  running?: boolean;
  /** Picked dates, shown instead of the month. */
  range?: { from: string; to: string } | null;
  today: string;
  /** Each card's face colour, by card id. */
  cardColors: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [view, setView] = useState<"category" | "card">("category");
  const at = Math.max(0, months.indexOf(month));
  const go = (query: string) =>
    start(() => router.replace(`/cards/spends?${query}`, { scroll: false }));
  const goMonth = (m: string) => go(`month=${m}`);
  const [picking, setPicking] = useState(false);
  const [from, setFrom] = useState(range?.from ?? `${month}-01`);
  const [to, setTo] = useState(range?.to ?? today);
  const nothing = range ? "No spends in these dates." : null;
  const byCategory: Row[] = spending.byCategory.map((s) => ({
    ...s,
    color: CATEGORY_COLOR[s.key],
  }));
  const byCard: Row[] = spending.byCard.map((s, i, all) => {
    const own = cardColors[s.key];
    // Two cards with the same face colour: the second uses a chart one.
    const shared = all.some((o, j) => j < i && cardColors[o.key] === own);
    return { ...s, color: own && !shared ? own : SERIES[i % SERIES.length] };
  });
  const toSort =
    (spending.items.people?.length ?? 0) + (spending.items.others?.length ?? 0);
  const leftOut = spending.items.not_personal ?? [];
  const categoryList = (
    <>
      <SliceList
        label="By category"
        rows={byCategory}
        items={spending.items}
        empty={nothing ?? "No spends this month."}
      />
      {toSort > 0 && (
        <p className="text-xs text-muted-foreground">
          {toSort} spend{toSort === 1 ? "" : "s"} not sorted yet. Open Paid to
          people or Others and tap one to give it a category.
        </p>
      )}
      {leftOut.length > 0 && (
        <ul className="mt-2 border-t text-sm" aria-label="Left out">
          <FoldRow
            slice={{
              key: "not_personal",
              label: CATEGORY_LABEL.not_personal,
              amount: spending.notPersonal,
              pct: 0,
              color: CATEGORY_COLOR.not_personal,
            }}
            items={leftOut}
            note="To your own account, investments and rent. Not counted as spending."
          />
        </ul>
      )}
    </>
  );
  const cardList = (
    <>
      <SliceList
        label="By card"
        rows={byCard}
        empty={
          nothing
            ? "No card spends in these dates."
            : "No card spends this month."
        }
      />
      {spending.upi > 0 && (
        <p className="tabular text-xs text-muted-foreground">
          {formatINR(spending.upi)} paid by UPI isn&apos;t on a card, so
          it&apos;s not here.
        </p>
      )}
    </>
  );

  return (
    // Phone: one column with two tabs. Laptop: the month, how it went and
    // By card on the left, By category on the right, both in view.
    <div
      className={cn(
        "space-y-4 transition-opacity lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[23rem_minmax(0,1fr)]",
        pending && "opacity-60",
      )}
    >
      <div className="space-y-4">
        {range ? (
          <div className="flex items-center justify-between gap-2">
            <h2 className="tabular text-base font-semibold">
              {formatDate(range.from)} to {formatDate(range.to)}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-10 shrink-0 text-primary"
              onClick={() => {
                setPicking(false);
                goMonth(range.to.slice(0, 7));
              }}
            >
              By month
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Earlier month"
              disabled={at >= months.length - 1}
              onClick={() => goMonth(months[at + 1])}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </Button>
            <h2 className="text-base font-semibold">{monthLabel(month)}</h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Later month"
              disabled={at <= 0}
              onClick={() => goMonth(months[at - 1])}
            >
              <ChevronRight className="size-5" aria-hidden />
            </Button>
          </div>
        )}

        {picking ? (
          <form
            aria-label="Pick dates"
            className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!from || !to) return;
              setPicking(false);
              go(`from=${from}&to=${to}`);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label="From" htmlFor="spend-from">
                <Input
                  id="spend-from"
                  type="date"
                  value={from}
                  max={to || today}
                  onChange={(e) => setFrom(e.target.value)}
                  required
                />
              </Field>
              <Field label="To" htmlFor="spend-to">
                <Input
                  id="spend-to"
                  type="date"
                  value={to}
                  min={from}
                  max={today}
                  onChange={(e) => setTo(e.target.value)}
                  required
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setPicking(false)}
              >
                Cancel
              </Button>
              <Button type="submit" className="min-h-11">
                Show
              </Button>
            </div>
          </form>
        ) : (
          // Weekly check-ins (owner, 30 Dec 2026), or any dates.
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["This week", weekRange(today, 0)],
                ["Last week", weekRange(today, 1)],
              ] as const
            ).map(([label, w]) => (
              <Button
                key={label}
                type="button"
                variant="outline"
                className="min-h-11"
                aria-pressed={range?.from === w.from && range?.to === w.to}
                onClick={() => go(`from=${w.from}&to=${w.to}`)}
              >
                {label}
              </Button>
            ))}
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setPicking(true)}
            >
              <CalendarRange className="size-4" aria-hidden />
              {range ? "Dates" : "Pick dates"}
            </Button>
          </div>
        )}

        {check ? (
          <PersonalCard
            check={check}
            spending={spending}
            running={running}
            label={range ? "Personal for these dates" : undefined}
            note={note}
          />
        ) : (
          <section
            aria-label="Spent"
            className="surface-card space-y-1 rounded-3xl border border-border/60 bg-card p-4"
          >
            <p className="text-sm text-muted-foreground">
              {running ? "Spent so far" : "Spent"}
            </p>
            <p className="tabular text-3xl font-semibold tracking-tight">
              {formatINR(spending.total)}
            </p>
            {note && (
              <p role="status" className="text-sm text-muted-foreground">
                {note}
              </p>
            )}
          </section>
        )}

        <section
          aria-labelledby="by-card-h"
          className="surface-card hidden rounded-3xl border border-border/60 bg-card p-4 lg:block"
        >
          <h2 id="by-card-h" className="font-semibold">
            By card
          </h2>
          {cardList}
        </section>
      </div>

      <section
        aria-label="Where it went"
        className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4 lg:space-y-1 lg:p-5"
      >
        <div
          role="tablist"
          aria-label="Group by"
          className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 lg:hidden"
        >
          {(
            [
              ["category", "By category"],
              ["card", "By card"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={view === k}
              className="min-h-10 rounded-lg text-sm aria-selected:bg-card aria-selected:font-medium aria-selected:shadow-sm"
              onClick={() => setView(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <h2 className="hidden font-semibold lg:block">By category</h2>
        <div
          className={cn("space-y-2", view !== "category" && "hidden lg:block")}
        >
          {categoryList}
        </div>
        {view === "card" && (
          <div className="space-y-3 lg:hidden">{cardList}</div>
        )}
      </section>
    </div>
  );
}

/**
 * The month against Personal (owner, 30 Dec 2026): what's left or how far
 * over, a bar, then whether wants can cover it or Personal should go up.
 */
function PersonalCard({
  check,
  spending,
  running,
  label,
  note,
}: {
  check: PersonalCheck;
  spending: MonthSpending;
  running: boolean;
  /** For picked dates: Personal spread over those days. */
  label?: string;
  note: string | null;
}) {
  const used =
    check.personal > 0
      ? Math.min(100, Math.round((check.spent / check.personal) * 100))
      : 100;
  const { want, need, unsure } = spending.kinds;
  return (
    <section
      aria-label="Personal this month"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
    >
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">
          {label ?? `Personal ${running ? "this month" : "that month"}`}
        </p>
        <p
          className={cn(
            "tabular text-3xl font-semibold tracking-tight",
            TONE[check.tone],
          )}
        >
          {check.headline}
        </p>
        <p className="tabular text-sm text-muted-foreground">
          {formatINR(check.spent)} spent{running ? " so far" : ""} of{" "}
          {formatINR(check.personal)}
        </p>
      </div>
      <span
        className="block h-2 overflow-hidden rounded-full bg-muted"
        aria-hidden
      >
        <span
          className={cn(
            "block h-full rounded-full",
            check.over > 0
              ? "bg-danger"
              : check.tone === "warning"
                ? "bg-warning"
                : "bg-success",
          )}
          style={{ width: `${Math.max(2, used)}%` }}
        />
      </span>
      <dl
        className="tabular grid grid-cols-3 gap-2 text-sm"
        role="group"
        aria-label="Wants and needs"
      >
        {(
          [
            ["Can cut", want],
            ["Needs", need],
            ["Not sorted", unsure],
          ] as const
        ).map(([label, amount]) => (
          <div key={label} className="rounded-2xl bg-muted/60 p-2">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold">{formatINR(amount)}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      {check.advice && (
        <p role="status" className="text-sm">
          {check.advice}
        </p>
      )}
      {check.raise && (
        <NextLink
          href="/goals/budget?do=personal"
          className={buttonVariants({
            variant: "outline",
            className: "min-h-11 w-full",
          })}
        >
          Change Personal on Budget
        </NextLink>
      )}
    </section>
  );
}

/** Rows for one grouping, or a line when there's nothing. */
function SliceList({
  label,
  rows,
  items,
  empty,
}: {
  label: string;
  rows: Row[];
  /** Given for categories: each row folds open to its spends. */
  items?: MonthSpending["items"];
  empty: string;
}) {
  if (rows.length === 0)
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
    );
  return (
    <ul className="divide-y text-sm" aria-label={label}>
      {rows.map((s) => {
        const list = items?.[s.key as Category];
        return list?.length ? (
          <FoldRow key={s.key} slice={s} items={list} />
        ) : (
          <li key={s.key}>
            <SliceLine slice={s} />
          </li>
        );
      })}
    </ul>
  );
}

/** One row: name and amount, then a bar for its share with the percent. */
function SliceLine({
  slice: s,
  open,
}: {
  slice: Row;
  /** Set for a row that folds open. */
  open?: boolean;
}) {
  const kind =
    s.key in CATEGORY_KIND
      ? KIND_LABEL[CATEGORY_KIND[s.key as Category]]
      : null;
  return (
    <span className="block space-y-1.5 py-3">
      <span className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 break-words font-medium">
          {s.label}
          {kind && (
            <span className="text-xs font-normal text-muted-foreground">
              {kind}
            </span>
          )}
          {open !== undefined && (
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform",
                open && "rotate-180",
              )}
              aria-hidden
            />
          )}
        </span>
        <span className="tabular shrink-0 font-semibold">
          {formatINR(s.amount)}
        </span>
      </span>
      {s.pct > 0 && (
        <span className="flex items-center gap-2">
          <span
            className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
            aria-hidden
          >
            <span
              className="block h-full rounded-full"
              style={{
                width: `${Math.max(2, Math.min(100, s.pct))}%`,
                background: s.color,
              }}
            />
          </span>
          <span className="tabular w-10 shrink-0 text-right text-xs text-muted-foreground">
            {s.pct}%
          </span>
        </span>
      )}
    </span>
  );
}

/** A card spend's merchant is tidied; a UPI payee stays as the bank gave it. */
const nameOf = (m: SpendItem) => (m.card ? merchantLabel(m.name) : m.name);

/**
 * A category that folds open to every spend in it: the name, the day and
 * card, and the amount, newest first. Tap a spend to move it.
 */
function FoldRow({
  slice,
  items,
  note,
}: {
  slice: Row;
  items: SpendItem[];
  /** A line at the top when open. */
  note?: string;
}) {
  const [open, setOpen] = useState(false);
  const [tagging, setTagging] = useState<string | null>(null);
  const id = `spends-${slice.key}`;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${slice.label}, ${formatINR(slice.amount)}, ${items.length} spend${items.length === 1 ? "" : "s"}`}
        onClick={() => setOpen((o) => !o)}
        className="press block w-full text-left"
      >
        <SliceLine slice={slice} open={open} />
      </button>
      {open && (
        <div id={id} className="expand-in pb-1 pl-3">
          {note && <p className="pb-1 text-xs text-muted-foreground">{note}</p>}
          <ul aria-label={`${slice.label} spends`} className="divide-y text-sm">
            {items.map((m) => {
              const key = `${m.source}-${m.id}`;
              const how = HOW[m.how];
              return (
                <li key={key}>
                  <button
                    type="button"
                    aria-expanded={tagging === key}
                    aria-label={`Pick a category for ${nameOf(m)}, ${formatINR(m.amount)}`}
                    className="press flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left"
                    onClick={() => setTagging((t) => (t === key ? null : key))}
                  >
                    <span className="min-w-0">
                      <span className="block break-words">{nameOf(m)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {[formatDate(m.date), m.card ?? "UPI", how]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="tabular shrink-0">
                      {formatINR(m.amount)}
                    </span>
                  </button>
                  {tagging === key && (
                    <CategoryPicker
                      item={m}
                      current={slice.key as Category}
                      onDone={() => setTagging(null)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </li>
  );
}

/**
 * Pick a category for a spend (owner, 30 Dec 2026). A business moves every
 * spend from it, now and later, by default; a person (an auto driver, a
 * friend) moves only this one, since the next payment may be for something
 * else. You can switch either way.
 */
function CategoryPicker({
  item,
  current,
  onDone,
}: {
  item: SpendItem;
  current: Category;
  onDone: () => void;
}) {
  const [pick, setPick] = useState<Category>(current);
  const [every, setEvery] = useState(!item.person);
  const { pending, run, errorText } = useRun(onDone);
  const name = nameOf(item);
  const save = (category: Category | null, everyFromPayee: boolean) =>
    run(() =>
      setSpendCategory({
        source: item.source,
        id: item.id,
        name: item.name,
        category,
        everyFromPayee,
      }),
    );
  return (
    <form
      aria-label={`Category for ${name}`}
      className="expand-in space-y-3 rounded-2xl bg-muted/60 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        save(pick, every);
      }}
    >
      <div
        role="radiogroup"
        aria-label="Category"
        className="flex flex-wrap gap-1.5"
      >
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={pick === c}
            onClick={() => setPick(c)}
            className={cn(
              "min-h-10 rounded-full border px-3 text-sm",
              pick === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border/60 bg-card",
            )}
          >
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={every}
          onChange={(e) => setEvery(e.target.checked)}
        />
        <span>Every spend from {name}, now and later</span>
      </label>
      {errorText}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={onDone}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="min-h-11"
          disabled={pending || (pick === current && item.how !== "guess")}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      {(item.how === "spend" || item.how === "payee") && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={() => save(null, item.how === "payee")}
        >
          Let the app pick
        </Button>
      )}
    </form>
  );
}
