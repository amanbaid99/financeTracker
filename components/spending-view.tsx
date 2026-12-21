"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { formatINR } from "@/lib/format";
import {
  monthLabel,
  type Category,
  type MonthSpending,
  type Slice,
} from "@/lib/spending";
import { cn } from "@/lib/utils";

const SERIES = Array.from({ length: 7 }, (_, i) => `var(--series-${i + 1})`);
// Each category keeps its colour from month to month. UPI and Others are
// greys: they're not a kind of spending.
const CATEGORY_COLOR: Record<Category, string> = {
  food: SERIES[0],
  groceries: SERIES[1],
  shopping: SERIES[2],
  travel: SERIES[3],
  bills: SERIES[4],
  fun: SERIES[5],
  health: SERIES[6],
  upi: "var(--muted-foreground)",
  others: "color-mix(in srgb, var(--muted-foreground) 45%, transparent)",
};

interface Chart {
  title: string;
  slices: (Slice & { color: string })[];
  empty: string;
}

/**
 * The month picker, a short note, then two donut charts (by category, by
 * card). Swipe the chart or use the arrows to switch.
 */
export function SpendingView({
  months,
  month,
  spending,
  note,
}: {
  /** This month, then months with spends, newest first. */
  months: string[];
  month: string;
  spending: MonthSpending;
  note: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const charts: Chart[] = [
    {
      title: "By category",
      slices: spending.byCategory.map((s) => ({
        ...s,
        color: CATEGORY_COLOR[s.key],
      })),
      empty: "No spends this month.",
    },
    {
      title: "By card",
      slices: spending.byCard.map((s, i) => ({
        ...s,
        color: SERIES[i % SERIES.length],
      })),
      empty: "No card spends this month.",
    },
  ];
  const [at, setAt] = useState(0);
  const go = (i: number) => setAt((i + charts.length) % charts.length);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const chart = charts[at];

  return (
    <div
      className={cn(
        "space-y-4 transition-opacity lg:mx-auto lg:max-w-xl",
        pending && "opacity-60",
      )}
    >
      {months.length > 1 && (
        <label className="block">
          <span className="sr-only">Month</span>
          <select
            value={month}
            onChange={(e) =>
              start(() =>
                router.replace(`/cards/spends?month=${e.target.value}`, {
                  scroll: false,
                }),
              )
            }
            className="min-h-11 w-full rounded-xl border bg-card px-3 text-sm font-medium"
          >
            {months.map((m, i) => (
              <option key={m} value={m}>
                {i === 0 ? `This month (${monthLabel(m)})` : monthLabel(m)}
              </option>
            ))}
          </select>
        </label>
      )}
      {months.length <= 1 && (
        <p className="text-sm font-medium text-muted-foreground">
          {monthLabel(month)}
        </p>
      )}

      <p
        role="status"
        className="rounded-2xl bg-primary/10 p-3 text-sm leading-relaxed"
      >
        {note}
      </p>

      <section
        aria-roledescription="carousel"
        aria-label="Spending charts"
        className="surface-card rounded-3xl border bg-card p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => go(at - 1)}
            aria-label="Previous chart"
            className="press inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <h2 className="text-base font-semibold" aria-live="polite">
            {chart.title}
          </h2>
          <button
            type="button"
            onClick={() => go(at + 1)}
            aria-label="Next chart"
            className="press inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>

        <div
          style={{ touchAction: "pan-y" }}
          onTouchStart={(e) => {
            const t = e.touches[0];
            touch.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const s = touch.current;
            touch.current = null;
            if (!s) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - s.x;
            // A short or mostly up-down drag still scrolls the page.
            if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(t.clientY - s.y))
              return;
            go(dx < 0 ? at + 1 : at - 1);
          }}
        >
          <ChartSlide key={at} chart={chart} total={chartTotal(chart)} />
        </div>

        <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
          {charts.map((c, i) => (
            <span
              key={c.title}
              className={cn(
                "size-1.5 rounded-full",
                i === at ? "bg-foreground" : "bg-muted-foreground/40",
              )}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

const chartTotal = (c: Chart) => c.slices.reduce((s, x) => s + x.amount, 0);

function ChartSlide({ chart, total }: { chart: Chart; total: number }) {
  if (total <= 0)
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        {chart.empty}
      </p>
    );
  return (
    <div className="expand-in">
      <Donut slices={chart.slices} total={total} label={chart.title} />
      <ul className="mt-4 divide-y text-sm" aria-label={chart.title}>
        {chart.slices.map((s) => (
          <li key={s.key} className="flex items-center gap-3 py-2.5">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: s.color }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 break-words">{s.label}</span>
            <span className="tabular shrink-0 text-muted-foreground">
              {s.pct}%
            </span>
            <span className="tabular w-24 shrink-0 text-right font-semibold">
              {formatINR(s.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A donut with a small gap between slices and the total in the middle. */
function Donut({
  slices,
  total,
  label,
}: {
  slices: Chart["slices"];
  total: number;
  label: string;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 1.2 : 0;
  const lens = slices.map((s) => (s.amount / total) * c);
  const starts = lens.map((_, i) =>
    lens.slice(0, i).reduce((t, n) => t + n, 0),
  );
  return (
    <div className="relative mx-auto mt-2 size-52">
      <svg
        viewBox="0 0 100 100"
        className="size-full -rotate-90"
        role="img"
        aria-label={`${label}: ${slices
          .map((s) => `${s.label} ${s.pct}%`)
          .join(", ")}`}
      >
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--muted)"
          strokeWidth="11"
        />
        {slices.map((s, i) => {
          const dash = Math.max(0.01, lens[i] - gap);
          return (
            <circle
              key={s.key}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="11"
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-starts[i]}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs text-muted-foreground">Spent</span>
        <span className="tabular text-xl font-semibold">
          {formatINR(total)}
        </span>
      </div>
    </div>
  );
}
