"use client";

import {
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { merchantLabel } from "@/lib/card-alerts";
import { formatDate, formatINR } from "@/lib/format";
import {
  PAYBACK_DAYS,
  type Credit,
  type LoanRepayment,
  type Suggestion,
} from "@/lib/paybacks";
import {
  answerPayback,
  setSpendCategory,
  setSpendsCategory,
  undoPayback,
} from "@/lib/spending-actions";
import {
  CATEGORIES,
  CATEGORY_KIND,
  CATEGORY_LABEL,
  monthLabel,
  net,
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

/** A payback you said yes to, for the Paid back list. */
export interface PaidRow {
  creditId: string;
  /** Who sent the money. */
  from: string;
  date: string;
  amount: number;
  spendName: string;
  card: boolean;
}

/** Money from people you can mark as paying back a spend. */
const Credits = createContext<Credit[]>([]);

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
  suggestions = [],
  paidRows = [],
  credits = [],
  before = null,
  beforeLabel = "",
  bigLimit = 0,
  oneOffs = [],
  toSort = [],
  places = [],
  loanSpends = [],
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
  /** Money from friends that looks like it paid back a spend. */
  suggestions?: Suggestion[];
  /** Paybacks you said yes to, for spends in these dates. */
  paidRows?: PaidRow[];
  /** Money from people you haven't answered for, to pick by hand. */
  credits?: Credit[];
  /** Last month's categories (the same days while this one runs). */
  before?: Partial<Record<Category, number>> | null;
  beforeLabel?: string;
  /** A single spend this big or more is a one-off. */
  bigLimit?: number;
  oneOffs?: SpendItem[];
  toSort?: SpendItem[];
  places?: { name: string; amount: number; count: number }[];
  /** Spends that look like they went toward a loan from a person. */
  loanSpends?: { repayment: LoanRepayment; item: SpendItem }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [view, setView] = useState<"category" | "card" | "place">("category");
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
  const change = (key: string) => {
    if (!before) return null;
    const now = spending.byCategory.find((c) => c.key === key)?.amount ?? 0;
    const was = before[key as Category] ?? 0;
    const diff = now - was;
    if (Math.abs(diff) < 100) return null;
    return diff > 0
      ? `${formatINR(diff)} more than ${beforeLabel}`
      : `${formatINR(-diff)} less than ${beforeLabel}`;
  };
  const leftOut = spending.items.not_personal ?? [];
  const categoryList = (
    <>
      <SliceList
        label="By category"
        rows={byCategory}
        items={spending.items}
        change={change}
        empty={nothing ?? "No spends this month."}
      />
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
            note="To your own account, investments, rent and loans you're paying back. Not counted as spending."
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
    <Credits.Provider value={credits}>
      {/* Phone: one column with two tabs. Laptop: the month, how it went and
        By card on the left, By category on the right, both in view. */}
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

          {toSort.length > 0 && <ToSort items={toSort} />}
          {loanSpends.length > 0 && <LoanSpends list={loanSpends} />}
          {suggestions.length > 0 && <PaybackSuggestions list={suggestions} />}
          {paidRows.length > 0 && (
            <PaidBack rows={paidRows} total={spending.paidBack} />
          )}
          {oneOffs.length > 0 && <BigSpends items={oneOffs} limit={bigLimit} />}

          {places.length > 0 && (
            <section
              aria-labelledby="places-h"
              className="surface-card hidden rounded-3xl border border-border/60 bg-card p-4 lg:block"
            >
              <h2 id="places-h" className="font-semibold">
                Top places
              </h2>
              <PlaceList places={places} />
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
            className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 lg:hidden"
          >
            {(
              [
                ["category", "By category"],
                ["card", "By card"],
                ["place", "By place"],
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
            className={cn(
              "space-y-2",
              view !== "category" && "hidden lg:block",
            )}
          >
            {categoryList}
          </div>
          {view === "card" && (
            <div className="space-y-3 lg:hidden">{cardList}</div>
          )}
          {view === "place" && (
            <div className="lg:hidden">
              {places.length ? (
                <PlaceList places={places} />
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {nothing ?? "No spends this month."}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </Credits.Provider>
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
        {check.oneOffCount > 0 && (
          <p className="tabular text-sm text-muted-foreground">
            Everyday {formatINR(check.everyday)} · big one-offs{" "}
            {formatINR(check.oneOffTotal)}
          </p>
        )}
        {check.forecast !== null && (
          <p
            className={cn(
              "tabular text-sm",
              check.forecast > check.personal
                ? "text-warning"
                : "text-muted-foreground",
            )}
          >
            At this pace, about {formatINR(check.forecast)} by the end of the
            month
          </p>
        )}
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
  change,
  empty,
}: {
  label: string;
  /** How a row compares with last month, or null. */
  change?: (key: string) => string | null;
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
        const diff = change?.(s.key) ?? null;
        return list?.length ? (
          <FoldRow key={s.key} slice={s} items={list} change={diff} />
        ) : (
          <li key={s.key}>
            <SliceLine slice={s} change={diff} />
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
  change,
}: {
  slice: Row;
  /** Set for a row that folds open. */
  open?: boolean;
  /** How it compares with last month (owner, 31 Dec 2026). */
  change?: string | null;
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
      {change && (
        <span className="tabular block text-xs text-muted-foreground">
          {change}
        </span>
      )}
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
  change,
}: {
  slice: Row;
  items: SpendItem[];
  /** A line at the top when open. */
  note?: string;
  change?: string | null;
}) {
  const [open, setOpen] = useState(false);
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
        <SliceLine slice={slice} open={open} change={change} />
      </button>
      {open && (
        <div id={id} className="expand-in pb-1 pl-3">
          {note && <p className="pb-1 text-xs text-muted-foreground">{note}</p>}
          <SpendList label={`${slice.label} spends`} items={items} />
        </div>
      )}
    </li>
  );
}

/** Spends, each tappable to move it to another category. */
function SpendList({
  label,
  items,
  showCategory = false,
}: {
  label: string;
  items: SpendItem[];
  /** Say which category each is in (lists that mix categories). */
  showCategory?: boolean;
}) {
  const [tagging, setTagging] = useState<string | null>(null);
  return (
    <ul aria-label={label} className="divide-y text-sm">
      {items.map((m) => {
        const key = `${m.source}-${m.id}`;
        const how = HOW[m.how];
        return (
          <li key={key}>
            <button
              type="button"
              aria-expanded={tagging === key}
              aria-label={`Pick a category for ${nameOf(m)}, ${formatINR(m.amount - m.paidBack)}`}
              className="press flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left"
              onClick={() => setTagging((t) => (t === key ? null : key))}
            >
              <span className="min-w-0">
                <span className="block break-words">{nameOf(m)}</span>
                <span className="block text-xs text-muted-foreground">
                  {[
                    formatDate(m.date),
                    m.card ?? "UPI",
                    showCategory && CATEGORY_LABEL[m.category],
                    how,
                    m.paidBack > 0 &&
                      `${formatINR(m.paidBack)} of ${formatINR(m.amount)} paid back`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="tabular shrink-0">
                {formatINR(m.amount - m.paidBack)}
              </span>
            </button>
            {tagging === key && (
              <CategoryPicker
                item={m}
                current={m.category}
                onDone={() => setTagging(null)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Spends to sort, biggest first (owner, 31 Dec 2026): in Paid to people or
 * Others, or guessed. A few at a time, the rest behind Show all.
 */
function ToSort({ items }: { items: SpendItem[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 5);
  return (
    <section
      aria-label="To sort"
      className="surface-card space-y-2 rounded-3xl border border-border/60 bg-card p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">To sort</h2>
        <span className="text-xs text-muted-foreground">
          {items.length} spend{items.length === 1 ? "" : "s"}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        Biggest first. Tap one to give it a category, or to say the guess is
        right.
      </p>
      <SpendList label="Spends to sort" items={shown} showCategory />
      {items.length > shown.length && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 w-full text-primary"
          onClick={() => setAll(true)}
        >
          Show all {items.length}
        </Button>
      )}
    </section>
  );
}

/**
 * Spends that look like they went toward a loan from a person (owner, 31
 * Dec 2026): bought for Mom and logged on her loan. Yes leaves them all out
 * of Personal; No on one keeps it where it is.
 */
function LoanSpends({
  list,
}: {
  list: { repayment: LoanRepayment; item: SpendItem }[];
}) {
  const { pending, run, errorText } = useRun();
  const total = list.reduce((t, m) => t + net(m.item), 0);
  const loans = [...new Set(list.map((m) => m.repayment.loan))].join(", ");
  return (
    <section
      aria-label="Paid toward a loan?"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
    >
      <h2 className="font-semibold">Paid toward a loan?</h2>
      <p className="tabular text-sm">
        {list.length} spend{list.length === 1 ? "" : "s"} ({formatINR(total)})
        match payments you logged on {loans}. They aren&apos;t your Personal
        spending.
      </p>
      <ul className="divide-y text-sm">
        {list.map(({ repayment: r, item: m }) => (
          <LoanSpendRow key={`${m.source}-${m.id}`} r={r} m={m} />
        ))}
      </ul>
      {errorText}
      <Button
        type="button"
        className="min-h-11 w-full"
        disabled={pending}
        onClick={() =>
          run(() =>
            setSpendsCategory({
              spends: list.map(({ item: m }) => ({
                source: m.source,
                id: m.id,
              })),
              category: "not_personal",
            }),
          )
        }
      >
        {pending
          ? "Saving…"
          : `Yes, leave ${list.length === 1 ? "it" : "them"} out`}
      </Button>
    </section>
  );
}

function LoanSpendRow({ r, m }: { r: LoanRepayment; m: SpendItem }) {
  const { pending, run, errorText } = useRun();
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block break-words">{nameOf(m)}</span>
          <span className="block text-xs text-muted-foreground">
            {[formatDate(m.date), m.card ?? "UPI", r.note]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <span className="tabular shrink-0">{formatINR(m.amount)}</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 shrink-0 text-primary"
          disabled={pending}
          aria-label={`Not for ${r.loan}: ${nameOf(m)}`}
          onClick={() =>
            run(() =>
              setSpendsCategory({
                spends: [{ source: m.source, id: m.id }],
                category: m.category,
              }),
            )
          }
        >
          No
        </Button>
      </div>
      {errorText}
    </li>
  );
}

/** The month's big one-offs (owner, 31 Dec 2026), biggest first. */
function BigSpends({ items, limit }: { items: SpendItem[]; limit: number }) {
  const [open, setOpen] = useState(false);
  const total = items.reduce((t, i) => t + net(i), 0);
  return (
    <section
      aria-label="Big one-offs"
      className="surface-card rounded-3xl border border-border/60 bg-card px-4"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="press flex min-h-12 w-full items-center justify-between gap-3 text-left text-sm"
      >
        <span className="flex items-center gap-1 font-medium">
          Big one-offs ({items.length})
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </span>
        <span className="tabular font-semibold">{formatINR(total)}</span>
      </button>
      {open && (
        <div className="expand-in border-t pb-1">
          <p className="py-2 text-xs text-muted-foreground">
            Single spends of {formatINR(limit)} or more. They don&apos;t decide
            whether Personal should go up.
          </p>
          <SpendList label="Big one-off spends" items={items} showCategory />
        </div>
      )}
    </section>
  );
}

/** Where most money went, by place (owner, 31 Dec 2026). */
function PlaceList({
  places,
}: {
  places: { name: string; amount: number; count: number }[];
}) {
  return (
    <ul className="divide-y text-sm" aria-label="Top places">
      {places.map((p) => (
        <li
          key={p.name}
          className="flex items-baseline justify-between gap-3 py-3"
        >
          <span className="min-w-0">
            <span className="block break-words font-medium">
              {merchantLabel(p.name)}
            </span>
            <span className="block text-xs text-muted-foreground">
              {p.count} spend{p.count === 1 ? "" : "s"}
            </span>
          </span>
          <span className="tabular shrink-0 font-semibold">
            {formatINR(p.amount)}
          </span>
        </li>
      ))}
    </ul>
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
      <PaidBackByHand item={item} run={run} pending={pending} />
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

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 864e5;
const spendName = (name: string | null, card: boolean) =>
  card ? merchantLabel(name) : name?.trim() || "No name";

/**
 * Money from friends that looks like it paid back a spend (owner, 30 Dec
 * 2026). Yes takes it off what you spent; No hides it for good. Nothing
 * counts until you say.
 */
function PaybackSuggestions({ list }: { list: Suggestion[] }) {
  return (
    <section
      aria-label="Paid back?"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
    >
      <h2 className="font-semibold">Paid back?</h2>
      <ul className="space-y-3">
        {list.map((s) => (
          <SuggestionRow key={s.credit.id} s={s} />
        ))}
      </ul>
    </section>
  );
}

function SuggestionRow({ s }: { s: Suggestion }) {
  const { pending, run, errorText } = useRun();
  const spend = spendName(s.spend.name, s.spend.source === "card");
  const from = s.credit.party?.trim() || "Someone";
  return (
    <li className="space-y-2 rounded-2xl bg-muted/60 p-3 text-sm">
      <p>
        <span className="tabular font-semibold">
          {formatINR(s.credit.amount)}
        </span>{" "}
        from {from} on {formatDate(s.credit.date)} looks like it paid back{" "}
        {s.half ? "half of " : ""}
        <span className="font-medium">{spend}</span> (
        <span className="tabular">{formatINR(s.spend.amount)}</span>,{" "}
        {formatDate(s.spend.date)}).
      </p>
      {errorText}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() => answerPayback({ creditId: s.credit.id, spend: null }))
          }
        >
          No
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          aria-label={`Yes, ${formatINR(s.credit.amount)} paid back ${spend}`}
          onClick={() =>
            run(() =>
              answerPayback({
                creditId: s.credit.id,
                spend: { source: s.spend.source, id: s.spend.id },
              }),
            )
          }
        >
          Yes, paid back
        </Button>
      </div>
    </li>
  );
}

/** What friends paid back in these dates, each with Undo. */
function PaidBack({ rows, total }: { rows: PaidRow[]; total: number }) {
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-label="Paid back by friends"
      className="surface-card rounded-3xl border border-border/60 bg-card px-4"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="press flex min-h-12 w-full items-center justify-between gap-3 text-left text-sm"
      >
        <span className="flex items-center gap-1 font-medium">
          Paid back by friends
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </span>
        <span className="tabular font-semibold">{formatINR(total)}</span>
      </button>
      {open && (
        <ul className="expand-in divide-y border-t pb-1 text-sm">
          <li className="py-2 text-xs text-muted-foreground">
            Not counted as spent.
          </li>
          {rows.map((r) => (
            <PaidBackRow key={r.creditId} r={r} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PaidBackRow({ r }: { r: PaidRow }) {
  const { pending, run, errorText } = useRun();
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block break-words">
            {spendName(r.spendName, r.card)}
          </span>
          <span className="block text-xs text-muted-foreground">
            {r.from}, {formatDate(r.date)}
          </span>
        </span>
        <span className="tabular shrink-0">{formatINR(r.amount)}</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 shrink-0 text-primary"
          disabled={pending}
          aria-label={`Undo ${formatINR(r.amount)} paid back by ${r.from}`}
          onClick={() => run(() => undoPayback({ creditId: r.creditId }))}
        >
          Undo
        </Button>
      </div>
      {errorText}
    </li>
  );
}

/**
 * A friend paid this spend back, picked by hand: money from a person in
 * the weeks after it that you haven't answered for yet.
 */
function PaidBackByHand({
  item,
  run,
  pending,
}: {
  item: SpendItem;
  run: (fn: () => Promise<{ ok: boolean; error?: string }>) => void;
  pending: boolean;
}) {
  const all = useContext(Credits);
  const left = item.amount - item.paidBack;
  const list = all.filter((c) => {
    const gap = dayNumber(c.date) - dayNumber(item.date);
    return gap >= 0 && gap <= PAYBACK_DAYS;
  });
  if (left <= 0 || list.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">
        A friend paid this back? Pick the money they sent.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {list.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={pending}
            onClick={() =>
              run(() =>
                answerPayback({
                  creditId: c.id,
                  spend: { source: item.source, id: item.id },
                }),
              )
            }
            className="tabular min-h-10 rounded-full border border-border/60 bg-card px-3 text-sm"
          >
            {formatINR(c.amount)} from {c.party?.trim() || "someone"},{" "}
            {formatDate(c.date)}
          </button>
        ))}
      </div>
    </div>
  );
}
