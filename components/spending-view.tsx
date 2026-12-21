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

// The chart's drawing box. Wider than tall, so names fit on both sides.
const W = 360;
const H = 220;
const CX = W / 2;
const CY = H / 2;
const R = 56;
const STROKE = 18;
/** Every slice of 1% or more gets its name on the chart. */
const LABEL_MIN_PCT = 1;
/** Two lines of label (name, percent) need this much room. */
const LABEL_GAP = 26;

interface Placed {
  key: string;
  name: string;
  pct: number;
  color: string;
  right: boolean;
  /** Where the line leaves the ring, bends, and where the text sits. */
  from: [number, number];
  bend: [number, number];
  y: number;
}

/**
 * Names for the bigger slices, outside the ring with a short line to each.
 * Labels on the same side are pushed apart so they never overlap.
 */
function placeLabels(slices: Chart["slices"], total: number): Placed[] {
  let start = 0;
  const raw = slices.flatMap((s) => {
    const share = s.amount / total;
    const mid = (start + share / 2) * 2 * Math.PI - Math.PI / 2;
    start += share;
    if (s.pct < LABEL_MIN_PCT) return [];
    const cos = Math.cos(mid);
    const sin = Math.sin(mid);
    const edge = R + STROKE / 2 + 2;
    return [
      {
        key: s.key,
        name: s.label.length > 14 ? `${s.label.slice(0, 13)}…` : s.label,
        pct: s.pct,
        color: s.color,
        right: cos >= 0,
        from: [CX + edge * cos, CY + edge * sin] as [number, number],
        want: CY + (R + 26) * sin,
        bendX: CX + (R + 22) * cos,
      },
    ];
  });
  const placed: Placed[] = [];
  for (const right of [true, false]) {
    const side = raw
      .filter((l) => l.right === right)
      .sort((a, b) => a.want - b.want);
    // Top down, keep a gap; then bottom up, keep inside the box.
    const ys = side.map((l) => l.want);
    for (let i = 0; i < ys.length; i++)
      ys[i] = Math.max(ys[i], i ? ys[i - 1] + LABEL_GAP : 14);
    for (let i = ys.length - 1; i >= 0; i--)
      ys[i] = Math.min(
        ys[i],
        i < ys.length - 1 ? ys[i + 1] - LABEL_GAP : H - 20,
      );
    side.forEach((l, i) =>
      placed.push({
        key: l.key,
        name: l.name,
        pct: l.pct,
        color: l.color,
        right,
        from: l.from,
        bend: [l.bendX, ys[i]],
        y: ys[i],
      }),
    );
  }
  return placed;
}

/**
 * A donut with a small gap between slices, the total in the middle and the
 * bigger slices named around it.
 */
function Donut({
  slices,
  total,
  label,
}: {
  slices: Chart["slices"];
  total: number;
  label: string;
}) {
  const c = 2 * Math.PI * R;
  const gap = slices.length > 1 ? 2 : 0;
  const lens = slices.map((s) => (s.amount / total) * c);
  const starts = lens.map((_, i) =>
    lens.slice(0, i).reduce((t, n) => t + n, 0),
  );
  const labels = placeLabels(slices, total);
  const textX = (l: Placed) => (l.right ? CX + R + 40 : CX - R - 40);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mx-auto mt-1 block w-full max-w-md"
      role="img"
      aria-label={`${label}: ${slices
        .map((s) => `${s.label} ${s.pct}%`)
        .join(", ")}`}
    >
      <g transform={`rotate(-90 ${CX} ${CY})`}>
        <circle
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={STROKE}
        />
        {slices.map((s, i) => {
          const dash = Math.max(0.01, lens[i] - gap);
          return (
            <circle
              key={s.key}
              cx={CX}
              cy={CY}
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={STROKE}
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-starts[i]}
            />
          );
        })}
      </g>
      <text
        x={CX}
        y={CY - 6}
        textAnchor="middle"
        className="fill-muted-foreground"
        fontSize="10"
      >
        Spent
      </text>
      <text
        x={CX}
        y={CY + 11}
        textAnchor="middle"
        className="tabular fill-foreground"
        fontSize="14"
        fontWeight="600"
      >
        {formatINR(total)}
      </text>
      {labels.map((l) => (
        <g key={l.key}>
          <polyline
            points={`${l.from.join(",")} ${l.bend.join(",")} ${textX(l) + (l.right ? -4 : 4)},${l.y}`}
            fill="none"
            stroke={l.color}
            strokeWidth="1"
          />
          <text
            x={textX(l)}
            y={l.y - 2}
            textAnchor={l.right ? "start" : "end"}
            className="fill-foreground"
            fontSize="11"
            fontWeight="600"
          >
            {l.name}
          </text>
          <text
            x={textX(l)}
            y={l.y + 11}
            textAnchor={l.right ? "start" : "end"}
            className="tabular fill-muted-foreground"
            fontSize="10"
          >
            {l.pct}%
          </text>
        </g>
      ))}
    </svg>
  );
}
