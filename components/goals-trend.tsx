"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { formatDate, formatINR, formatINRCompact } from "@/lib/format";
import type { TrendPoint } from "@/lib/net-worth-trend";

/** "−₹1,79,483" for a negative amount. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;
const signedChange = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatINRCompact(Math.abs(n))}`;
/** 2026-11-06 -> 6 Nov */
const shortDay = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");

const W = 300;
const H = 88;
const PAD = 6;

/**
 * One line over time. Tap or drag on it to read a day's number; it goes back
 * to the latest when you let go.
 */
function Line({
  label,
  points,
}: {
  label: string;
  points: { day: string; value: number }[];
}) {
  const gradient = useId();
  const [at, setAt] = useState<number | null>(null);
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  // Spaced by date, so a long gap between updates looks long.
  const time = points.map((p) => Date.parse(`${p.day}T00:00:00Z`));
  const start = time[0];
  const length = time.at(-1)! - start;
  const x = (i: number) => (length ? ((time[i] - start) / length) * W : W / 2);
  const y = (v: number) =>
    max === min ? H / 2 : PAD + (1 - (v - min) / span) * (H - PAD * 2);
  const path = points
    .map(
      (p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`,
    )
    .join(" ");
  const shown = points[at ?? points.length - 1];
  const first = points[0];
  const change = shown.value - first.value;
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const share = (e.clientX - box.left) / box.width;
    // The point nearest to the finger.
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) / W - share) < Math.abs(x(best) / W - share)) best = i;
    });
    setAt(best);
  };
  const zero = min < 0 && max > 0 ? y(0) : null;

  return (
    <figure className="space-y-2">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-hero-muted">{label}</span>
        <span className="tabular text-xs text-hero-muted">
          {at === null ? "Today" : shortDay(shown.day)}
        </span>
      </figcaption>
      <p className="tabular flex items-baseline justify-between gap-3">
        <span className="text-lg font-semibold">{signed(shown.value)}</span>
        {points.length > 1 && (
          <span
            className={
              change < 0
                ? "text-xs text-hero-negative"
                : "text-xs text-hero-positive"
            }
          >
            {signedChange(change)} since {shortDay(first.day)}
          </span>
        )}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-24 w-full touch-none text-hero-accent"
        role="img"
        aria-label={`${label}: ${signed(first.value)} on ${formatDate(first.day)}, ${signed(points.at(-1)!.value)} today`}
        onPointerDown={pick}
        onPointerMove={(e) =>
          (e.buttons || e.pointerType === "mouse") && pick(e)
        }
        onPointerUp={(e) => e.pointerType !== "mouse" && setAt(null)}
        onPointerLeave={() => setAt(null)}
        onPointerCancel={() => setAt(null)}
      >
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {zero !== null && (
          <line
            x1="0"
            x2={W}
            y1={zero}
            y2={zero}
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {points.length > 1 && (
          <path d={`${path} L${W},${H} L0,${H} Z`} fill={`url(#${gradient})`} />
        )}
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {at !== null && (
          <line
            x1={x(at)}
            x2={x(at)}
            y1="0"
            y2={H}
            stroke="currentColor"
            strokeOpacity="0.5"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      <p className="tabular flex justify-between text-[11px] text-hero-muted/80">
        <span>{shortDay(first.day)}</span>
        <span>Today</span>
      </p>
    </figure>
  );
}

/**
 * The fold at the bottom of the Goals card: net worth and savings over time.
 * Closed by default so the card stays short.
 */
export function GoalsTrend({ points }: { points: TrendPoint[] }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className="border-t border-white/10 pt-3 lg:col-span-2 lg:mt-5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
        className="press flex w-full items-center justify-between gap-3 py-1 text-sm text-hero-muted hover:text-hero-foreground lg:w-auto lg:justify-start lg:gap-1.5"
      >
        {open ? "Hide trend" : "Show trend"}
        <ChevronDown
          aria-hidden
          className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id={panel} className="mt-4 grid gap-6 lg:grid-cols-2 lg:gap-14">
          {points.length < 2 && (
            <p className="text-xs text-hero-muted lg:col-span-2">
              The line grows as your holdings and loans change.
            </p>
          )}
          <Line
            label="Net worth"
            points={points.map((p) => ({ day: p.day, value: p.own - p.owe }))}
          />
          <Line
            label="Savings"
            points={points.map((p) => ({ day: p.day, value: p.own }))}
          />
        </div>
      )}
    </div>
  );
}
