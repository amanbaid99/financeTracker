"use client";

import {
  ArrowLeftRight,
  CalendarRange,
  Car,
  CircleHelp,
  HeartPulse,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingBasket,
  Ticket,
  Users,
  Utensils,
  type LucideIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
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
  saveSplit,
  setSpendsCategory,
  undoPayback,
} from "@/lib/spending-actions";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  monthLabel,
  net,
  placesIn,
  type Category,
  type MonthSpending,
  type MoneyFlow,
  type Slice,
  type SpendItem,
  weekRange,
} from "@/lib/spending";
import {
  addSpendToSplitter,
  removeSpendFromSplitter,
} from "@/lib/splitter-actions";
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
  spendId: string;
  /** Who sent the money. */
  from: string;
  date: string;
  amount: number;
  spendName: string;
  card: boolean;
}

/** Money from people you can mark as paying back a spend. */
const Credits = createContext<Credit[]>([]);
/** Loans from a person, for a split's "the rest went toward". */
const PersonLoans = createContext<{ id: string; name: string }[]>([]);
/** People in the Splitter, to put a spend in their ledger. */
const SplitPeople = createContext<{ id: string; name: string }[]>([]);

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
  flow,
  running = false,
  range = null,
  today,
  cardColors,
  suggestions = [],
  paidRows = [],
  credits = [],
  before = null,
  beforeLabel = "",
  beforeTotal = null,
  trend = [],
  biggest = [],
  toSort = [],
  places = [],
  loanSpends = [],
  stillOwed = [],
  personLoans = [],
  splitPeople = [],
}: {
  /** This month, then months with spends, newest first. */
  months: string[];
  month: string;
  spending: MonthSpending;
  /** A line under the total, for picked dates. */
  note: string | null;
  /** Where all the money out went (owner, 31 Dec 2026). */
  flow: MoneyFlow;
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
  /** Last month's total spending (the same days while this one runs). */
  beforeTotal?: number | null;
  /** Six months of spending, oldest first. */
  trend?: { month: string; total: number }[];
  /** The biggest spends, biggest first. */
  biggest?: SpendItem[];
  toSort?: SpendItem[];
  places?: { name: string; amount: number; count: number }[];
  /** Spends that look like they went toward a loan from a person. */
  loanSpends?: { repayment: LoanRepayment; item: SpendItem }[];
  /** Splits not paid back yet, every month (owner, 31 Dec 2026). */
  stillOwed?: SpendItem[];
  /** Loans from a person, for "the rest went toward a loan". */
  personLoans?: { id: string; name: string }[];
  splitPeople?: { id: string; name: string }[];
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
  const categoryList = (
    <>
      {byCategory.length > 0 && <FlowBar rows={byCategory} />}
      <SliceList
        label="By category"
        rows={byCategory}
        items={spending.items}
        change={change}
        places
        empty={nothing ?? "No spends this month."}
      />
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
      <PersonLoans.Provider value={personLoans}>
        <SplitPeople.Provider value={splitPeople}>
          {/* Phone: one column with two tabs. Laptop: the month, how it went and
        By card on the left, By category on the right, both in view. */}
          <div
            className={cn(
              // Phone: one column, Where it went right after the trend. Laptop:
              // the left column beside Where it went.
              "flex flex-col gap-4 transition-opacity lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[23rem_minmax(0,1fr)]",
              pending && "opacity-60",
            )}
          >
            <div className="max-lg:contents lg:space-y-4">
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
                  <h2 className="text-base font-semibold">
                    {monthLabel(month)}
                  </h2>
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
                      aria-pressed={
                        range?.from === w.from && range?.to === w.to
                      }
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

              <HeroCard
                label={
                  range
                    ? "Spent in these dates"
                    : running
                      ? "Spent so far"
                      : `Spent in ${monthLabel(month).split(" ")[0]}`
                }
                spending={spending}
                beforeTotal={beforeTotal}
                beforeLabel={beforeLabel}
                running={running}
              />
              {trend.some((t) => t.total > 0) && (
                <TrendChart
                  trend={trend}
                  month={range ? null : month}
                  onPick={(m) => goMonth(m)}
                />
              )}
              <div className="space-y-4 max-lg:order-2">
                <FlowCard
                  flow={flow}
                  label={
                    range
                      ? "Money out in these dates"
                      : `Money out ${running ? "so far" : `in ${monthLabel(month).split(" ")[0]}`}`
                  }
                  note={note}
                />

                {toSort.length > 0 && <ToSort items={toSort} />}
                {loanSpends.length > 0 && <LoanSpends list={loanSpends} />}
                {suggestions.length > 0 && (
                  <PaybackSuggestions list={suggestions} />
                )}
                {paidRows.length > 0 && (
                  <PaidBack rows={paidRows} total={spending.paidBack} />
                )}
                {stillOwed.length > 0 && <StillOwed items={stillOwed} />}
                {biggest.length > 0 && <Biggest items={biggest} />}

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
            </div>

            <section
              aria-label="Where it went"
              className="surface-card space-y-3 max-lg:order-1 rounded-3xl border border-border/60 bg-card p-4 lg:space-y-1 lg:p-5"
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
        </SplitPeople.Provider>
      </PersonLoans.Provider>
    </Credits.Provider>
  );
}

/** Rows for one grouping, or a line when there's nothing. */
function SliceList({
  label,
  rows,
  items,
  change,
  places = false,
  empty,
}: {
  label: string;
  /** Categories open to the places in them, then each place's spends. */
  places?: boolean;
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
          <FoldRow
            key={s.key}
            slice={s}
            items={list}
            change={diff}
            places={places}
          />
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
  return (
    <span className="block space-y-1.5 py-3">
      <span className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 break-words font-medium">
          {s.label}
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
  places = false,
}: {
  slice: Row;
  items: SpendItem[];
  /** A line at the top when open. */
  note?: string;
  change?: string | null;
  /** Show the places in it first, each opening to its spends. */
  places?: boolean;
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
          {places ? (
            <PlaceFolds label={slice.label} items={items} />
          ) : (
            <SpendList label={`${slice.label} spends`} items={items} />
          )}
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
              aria-label={`Pick a category for ${nameOf(m)}, ${formatINR(m.counted)}`}
              className="press flex min-h-11 w-full items-center gap-3 py-2 text-left"
              onClick={() => setTagging((t) => (t === key ? null : key))}
            >
              <CategoryIcon category={m.category} />
              <span className="min-w-0 flex-1">
                <span className="block break-words">{nameOf(m)}</span>
                <span className="block text-xs text-muted-foreground">
                  {[
                    formatDate(m.date),
                    m.card ?? "UPI",
                    showCategory && CATEGORY_LABEL[m.category],
                    how,
                    m.split &&
                      (m.split.loan
                        ? `your share of ${formatINR(m.amount)}, the rest toward ${m.split.loan}`
                        : m.split.splitter
                          ? `your share of ${formatINR(m.amount)}, in Splitter with ${m.split.splitter}`
                          : `your share of ${formatINR(m.amount)}`),
                    m.paidBack > 0 && `${formatINR(m.paidBack)} paid back`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="tabular shrink-0">{formatINR(m.counted)}</span>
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
      <SplitEditor item={item} />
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
          onClick={() =>
            run(() => undoPayback({ creditId: r.creditId, spendId: r.spendId }))
          }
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

/**
 * Split a spend (owner, 31 Dec 2026): only your share counts. The rest is
 * owed by someone, or went toward a loan from a person, such as Mom's.
 */
function SplitEditor({ item }: { item: SpendItem }) {
  const loans = useContext(PersonLoans);
  const people = useContext(SplitPeople);
  // In the Splitter with this person (owner, 1 Jan 2027).
  const [personId, setPersonId] = useState<string | null>(
    people.find((p) => p.name === item.split?.splitter)?.id ?? null,
  );
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState<number | null>(
    item.split?.share ?? Math.round(item.amount / 2),
  );
  const [who, setWho] = useState(item.split?.who ?? "");
  const [loanId, setLoanId] = useState<string | null>(
    loans.find((l) => l.name === item.split?.loan)?.id ?? null,
  );
  const { pending, run, errorText } = useRun();
  const save = (s: number | null) =>
    run(() =>
      item.split?.splitter && s === null
        ? removeSpendFromSplitter(item.source, item.id)
        : personId && s !== null
          ? addSpendToSplitter({
              personId,
              source: item.source,
              id: item.id,
              myShare: s,
            })
          : saveSplit({
              source: item.source,
              id: item.id,
              share: s,
              who: who.trim() || null,
              loanId,
            }),
    );
  if (!open)
    return (
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full"
        onClick={() => setOpen(true)}
      >
        {item.split
          ? item.split.splitter
            ? `In Splitter with ${item.split.splitter}: your share ${formatINR(item.split.share)}`
            : `Split: your share ${formatINR(item.split.share)}`
          : "Split this"}
      </Button>
    );
  const rest = item.amount - (share ?? 0);
  return (
    <div
      role="group"
      aria-label="Split"
      className="space-y-2 rounded-2xl border border-border/60 bg-card p-3"
    >
      <Field label="Your share" htmlFor={`share-${item.id}`}>
        <MoneyInput id={`share-${item.id}`} value={share} onChange={setShare} />
      </Field>
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["Half", 2],
            ["A third", 3],
            ["A quarter", 4],
            ...(personId ? ([["All theirs", 0]] as const) : []),
          ] as const
        ).map(([label, n]) => (
          <button
            key={label}
            type="button"
            onClick={() => setShare(n === 0 ? 0 : Math.round(item.amount / n))}
            className="min-h-10 rounded-full border border-border/60 bg-card px-3 text-sm"
          >
            {label}
          </button>
        ))}
      </div>
      <p className="tabular text-xs text-muted-foreground">
        The rest, {formatINR(Math.max(0, rest))},{" "}
        {personId
          ? `goes on ${people.find((p) => p.id === personId)?.name}'s Splitter balance.`
          : loanId
            ? `went toward ${loans.find((l) => l.id === loanId)?.name}.`
            : "is owed to you."}
      </p>
      {(loans.length > 0 || people.length > 0) && (
        <div
          role="radiogroup"
          aria-label="The rest"
          className="flex flex-wrap gap-1.5"
        >
          {[
            { id: null as string | null, name: "Owed to me", kind: "owed" },
            ...people.map((p) => ({ ...p, kind: "person" })),
            ...loans.map((l) => ({ ...l, kind: "loan" })),
          ].map((l) => {
            const on =
              l.kind === "person"
                ? personId === l.id
                : l.kind === "loan"
                  ? !personId && loanId === l.id
                  : !personId && !loanId;
            return (
              <button
                key={`${l.kind}-${l.id ?? "owed"}`}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setPersonId(l.kind === "person" ? l.id : null);
                  setLoanId(l.kind === "loan" ? l.id : null);
                }}
                className={cn(
                  "min-h-10 rounded-full border px-3 text-sm",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border/60 bg-card",
                )}
              >
                {l.kind === "person"
                  ? `Splitter: ${l.name}`
                  : l.kind === "loan"
                    ? `Toward ${l.name}`
                    : l.name}
              </button>
            );
          })}
        </div>
      )}
      {!loanId && !personId && (
        <Field label="Who owes it (optional)" htmlFor={`who-${item.id}`}>
          <Input
            id={`who-${item.id}`}
            value={who}
            maxLength={60}
            onChange={(e) => setWho(e.target.value)}
          />
        </Field>
      )}
      {errorText}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => (item.split ? save(null) : setOpen(false))}
        >
          {item.split ? "Remove split" : "Cancel"}
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={
            pending ||
            share === null ||
            share >= item.amount ||
            (share === 0 && !personId)
          }
          onClick={() => save(share)}
        >
          {pending ? "Saving…" : "Save split"}
        </Button>
      </div>
    </div>
  );
}

/** Splits still owed to you, newest first (owner, 31 Dec 2026). */
function StillOwed({ items }: { items: SpendItem[] }) {
  const total = items.reduce((t, i) => t + i.owed, 0);
  return (
    <section
      aria-label="Still owed to you"
      className="surface-card space-y-2 rounded-3xl border border-border/60 bg-card p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Still owed to you</h2>
        <span className="tabular font-semibold">{formatINR(total)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        From spends you split. When their money comes in, say Yes under Paid
        back? and it comes off here.
      </p>
      <ul className="divide-y text-sm">
        {items.map((i) => (
          <li
            key={`${i.source}-${i.id}`}
            className="flex items-center justify-between gap-3 py-2"
          >
            <span className="min-w-0">
              <span className="block break-words">
                {i.split?.who || "Someone"}
              </span>
              <span className="block text-xs text-muted-foreground">
                {nameOf(i)} · {formatDate(i.date)}
              </span>
            </span>
            <span className="tabular shrink-0">{formatINR(i.owed)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Each category's share as one bar, read left to right (owner, 31 Dec 2026). */
function FlowBar({ rows }: { rows: Row[] }) {
  return (
    <span
      className="mb-1 flex h-3 w-full overflow-hidden rounded-full bg-muted"
      role="img"
      aria-label={rows.map((r) => `${r.label} ${r.pct}%`).join(", ")}
    >
      {rows.map((r) => (
        <span
          key={r.key}
          className="block h-full"
          style={{ width: `${r.pct}%`, background: r.color }}
        />
      ))}
    </span>
  );
}

/**
 * Where the money went (owner, 31 Dec 2026): everything that left your
 * accounts, split into your spending and what wasn't. Each part opens to
 * its spends.
 */
function FlowCard({
  flow,
  label,
  note,
}: {
  flow: MoneyFlow;
  label: string;
  note: string | null;
}) {
  const parts: {
    key: string;
    label: string;
    hint: string;
    amount: number;
    items?: SpendItem[];
  }[] = [
    {
      key: "spending",
      label: "Your spending",
      hint: "Card spends and UPI, your share only.",
      amount: flow.spending,
    },
    {
      key: "others",
      label: "Others' share",
      hint: "What friends paid back, and their part of spends you split.",
      amount: flow.forOthers,
    },
    {
      key: "investments",
      label: "Investments",
      hint: "SIPs and money sent to invest.",
      amount: flow.investments.amount,
      items: flow.investments.items,
    },
    {
      key: "own",
      label: "To your own accounts",
      hint: "Moved between your accounts.",
      amount: flow.ownAccounts.amount,
      items: flow.ownAccounts.items,
    },
    {
      key: "other",
      label: "Other money out",
      hint: "Rent, loans and anything you marked Not personal.",
      amount: flow.other.amount,
      items: flow.other.items,
    },
  ].filter((p) => p.amount > 0);
  return (
    <section
      aria-label="Money out"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
    >
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="tabular text-3xl font-semibold tracking-tight">
          {formatINR(flow.out)}
        </p>
        {note && (
          <p role="status" className="text-sm text-muted-foreground">
            {note}
          </p>
        )}
      </div>
      <ul className="divide-y text-sm" aria-label="Where the money went">
        {parts.map((p) => (
          <FlowPart key={p.key} part={p} out={flow.out} />
        ))}
      </ul>
    </section>
  );
}

function FlowPart({
  part: p,
  out,
}: {
  part: {
    key: string;
    label: string;
    hint: string;
    amount: number;
    items?: SpendItem[];
  };
  out: number;
}) {
  const [open, setOpen] = useState(false);
  const pct = out > 0 ? Math.round((p.amount / out) * 100) : 0;
  const line = (
    <span className="block space-y-1 py-2.5">
      <span className="flex items-baseline justify-between gap-3">
        <span
          className={cn(
            "flex items-center gap-1",
            p.key === "spending" && "font-semibold",
          )}
        >
          {p.label}
          {p.items?.length ? (
            <ChevronDown
              className={cn(
                "size-4 text-muted-foreground transition-transform",
                open && "rotate-180",
              )}
              aria-hidden
            />
          ) : null}
        </span>
        <span className="tabular shrink-0 font-semibold">
          {formatINR(p.amount)}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {pct}%
          </span>
        </span>
      </span>
      <span className="block text-xs text-muted-foreground">{p.hint}</span>
    </span>
  );
  return (
    <li>
      {p.items?.length ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="press block w-full text-left"
        >
          {line}
        </button>
      ) : (
        line
      )}
      {open && p.items && (
        <div className="expand-in pb-1 pl-3">
          <SpendList label={`${p.label} spends`} items={p.items} />
        </div>
      )}
    </li>
  );
}

/** A category's places, each opening to its spends (owner, 31 Dec 2026). */
function PlaceFolds({ label, items }: { label: string; items: SpendItem[] }) {
  const places = placesIn(items);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="divide-y text-sm" aria-label={`${label} places`}>
      {places.map((p) => (
        <li key={p.name}>
          <button
            type="button"
            aria-expanded={open === p.name}
            onClick={() => setOpen((o) => (o === p.name ? null : p.name))}
            className="press flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left"
          >
            <span className="min-w-0">
              <span className="flex items-center gap-1 break-words">
                {merchantLabel(p.name)}
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform",
                    open === p.name && "rotate-180",
                  )}
                  aria-hidden
                />
              </span>
              <span className="block text-xs text-muted-foreground">
                {p.items.length} spend{p.items.length === 1 ? "" : "s"}
              </span>
            </span>
            <span className="tabular shrink-0">{formatINR(p.amount)}</span>
          </button>
          {open === p.name && (
            <div className="expand-in pb-1 pl-3">
              <SpendList label={`${p.name} spends`} items={p.items} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The biggest spends of the month (owner, 31 Dec 2026). */
function Biggest({ items }: { items: SpendItem[] }) {
  return (
    <section
      aria-label="Biggest spends"
      className="surface-card space-y-1 rounded-3xl border border-border/60 bg-card p-4"
    >
      <h2 className="font-semibold">Biggest spends</h2>
      <SpendList label="Biggest spends list" items={items} showCategory />
    </section>
  );
}

const CATEGORY_ICON: Record<Category, LucideIcon> = {
  food: Utensils,
  groceries: ShoppingBasket,
  shopping: ShoppingBag,
  daily_travel: Car,
  travel: Plane,
  bills: Receipt,
  fun: Ticket,
  health: HeartPulse,
  people: Users,
  others: CircleHelp,
  not_personal: ArrowLeftRight,
};

/** A spend's category as a small round icon (owner's references, 31 Dec 2026). */
function CategoryIcon({ category }: { category: Category }) {
  const Icon = CATEGORY_ICON[category];
  return (
    <span
      className="flex size-9 shrink-0 items-center justify-center rounded-full"
      style={{
        background: `color-mix(in srgb, ${CATEGORY_COLOR[category]} 16%, transparent)`,
      }}
      aria-hidden
    >
      <Icon className="size-4 text-foreground" />
    </span>
  );
}

/**
 * The month's spending as the headline (owner, 31 Dec 2026): your share of
 * card and UPI spends, how it compares with last month, and the split
 * between cards and UPI.
 */
function HeroCard({
  label,
  spending,
  beforeTotal,
  beforeLabel,
  running,
}: {
  label: string;
  spending: MonthSpending;
  beforeTotal: number | null;
  beforeLabel: string;
  running: boolean;
}) {
  const diff = beforeTotal === null ? null : spending.total - beforeTotal;
  return (
    <section
      aria-label="Spent"
      className="hero-card space-y-2 rounded-[28px] p-5"
    >
      <p className="text-sm text-hero-muted">{label}</p>
      <p className="tabular text-4xl font-semibold tracking-tight">
        {formatINR(spending.total)}
      </p>
      {diff !== null && Math.abs(diff) >= 100 && (
        <p className="tabular text-sm text-hero-muted">
          {formatINR(Math.abs(diff))} {diff > 0 ? "more" : "less"} than{" "}
          {beforeLabel}
          {running ? " by this date" : ""}
        </p>
      )}
      <p className="tabular text-sm text-hero-muted">
        Cards {formatINR(spending.cards)} · UPI {formatINR(spending.upi)}
      </p>
    </section>
  );
}

/**
 * Six months of spending as columns (owner's references, 31 Dec 2026): one
 * hue, the month on screen in full and the rest lighter. Tap a column to
 * open that month; its amount shows on hover or focus.
 */
function TrendChart({
  trend,
  month,
  onPick,
}: {
  trend: { month: string; total: number }[];
  month: string | null;
  onPick: (month: string) => void;
}) {
  const max = Math.max(...trend.map((t) => t.total), 1);
  const [hover, setHover] = useState<string | null>(null);
  const shown = trend.find((t) => t.month === (hover ?? month)) ?? null;
  return (
    <section
      aria-labelledby="trend-h"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="trend-h" className="font-semibold">
          Spending trend
        </h2>
        {shown && (
          <span className="tabular text-sm text-muted-foreground">
            {monthLabel(shown.month).split(" ")[0]}: {formatINR(shown.total)}
          </span>
        )}
      </div>
      <div
        className="flex h-32 items-end gap-2 border-b border-border/60"
        role="list"
        aria-label="Spending by month"
      >
        {trend.map((t) => {
          const on = t.month === month;
          return (
            <button
              key={t.month}
              type="button"
              role="listitem"
              aria-label={`${monthLabel(t.month)}, ${formatINR(t.total)}`}
              aria-current={on ? "true" : undefined}
              onMouseEnter={() => setHover(t.month)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(t.month)}
              onBlur={() => setHover(null)}
              onClick={() => onPick(t.month)}
              className="press flex h-full flex-1 items-end justify-center"
            >
              <span
                className="block w-full max-w-10 rounded-t-[4px]"
                style={{
                  height: `${t.total > 0 ? Math.max(3, (t.total / max) * 100) : 0}%`,
                  background: on
                    ? "var(--series-1)"
                    : "color-mix(in srgb, var(--series-1) 35%, transparent)",
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="flex gap-2" aria-hidden>
        {trend.map((t) => (
          <span
            key={t.month}
            className={cn(
              "flex-1 text-center text-xs",
              t.month === month ? "font-semibold" : "text-muted-foreground",
            )}
          >
            {monthLabel(t.month).slice(0, 3)}
          </span>
        ))}
      </div>
    </section>
  );
}
