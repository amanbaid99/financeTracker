"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { addMonths } from "@/lib/dates";
import { formatINR, formatINRCompact } from "@/lib/format";
import type { WorthPoint, WorthProjection } from "@/lib/net-worth-projection";
import { cn } from "@/lib/utils";

/** "−₹1,79,483" for a negative amount. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${formatINR(Math.abs(n))}`;

const MONTH = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const DAY = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const monthYear = (day: string) => MONTH.format(at(day));

const RANGES = [
  { id: "1y", label: "1Y", months: 12 },
  { id: "5y", label: "5Y", months: 60 },
  { id: "all", label: "All", months: null },
] as const;
type Range = (typeof RANGES)[number]["id"];

const H = 168;
const TOP = 14;
const BOTTOM = 22;

/**
 * Net worth with what you own and what you owe on one chart: recorded days
 * as solid lines, the projection dotted. Tap the chart to read a point.
 */
export function NetWorthHero({
  projection,
  label = "Your money",
  detailsHref,
}: {
  projection: WorthProjection;
  /** Accessible name of the section. */
  label?: string;
  /** Shows a Details link (Home). */
  detailsHref?: string;
}) {
  const { points, cross, ahead, debtFree, monthlySip } = projection;
  const todayIdx = points.filter((p) => !p.projected).length - 1;
  const today = points[todayIdx];
  const [range, setRange] = useState<Range>("all");
  const [sel, setSel] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setWidth(Math.max(200, Math.round(e.contentRect.width))),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The points in view: a range reaches as far back as it does forward.
  const view = useMemo(() => {
    const r = RANGES.find((x) => x.id === range)!;
    if (r.months === null) return points.map((p, i) => ({ p, i }));
    const from = addMonths(today.day, -r.months);
    const to = addMonths(today.day, r.months);
    return points
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.day >= from && p.day <= to);
  }, [points, range, today.day]);

  const shown = sel !== null && view.some((v) => v.i === sel) ? sel : todayIdx;
  const cur = points[shown];
  const net = cur.own - cur.owe;
  const hasProjection = points.length > todayIdx + 1;

  // Change since the first recorded day, when there's more than one.
  const first = points[0];
  const change = todayIdx > 0 ? today.own - today.owe - (first.own - first.owe) : null;

  const t0 = at(view[0].p.day);
  const t1 = at(view[view.length - 1].p.day);
  const span = t1 - t0 || 1;
  const top = Math.max(1, ...view.map(({ p }) => Math.max(p.own, p.owe))) * 1.08;
  const x = (p: WorthPoint) =>
    view.length === 1 ? width / 2 : ((at(p.day) - t0) / span) * (width - 2) + 1;
  const y = (v: number) => TOP + (1 - v / top) * (H - TOP - BOTTOM);
  const line = (list: WorthPoint[], key: "own" | "owe") =>
    list
      .map((p, k) => `${k ? "L" : "M"}${x(p).toFixed(1)},${y(p[key]).toFixed(1)}`)
      .join("");
  const pts = view.map((v) => v.p);
  // Past ends at today and the projection starts there, so they join up.
  const past = pts.filter((p) => !p.projected);
  const future = pts.filter((p, k) => p.projected || pts[k + 1]?.projected);
  const ownArea =
    pts.length > 1
      ? `${line(pts, "own")}L${x(pts[pts.length - 1]).toFixed(1)},${y(0)}L${x(pts[0]).toFixed(1)},${y(0)}Z`
      : "";
  const crossPoint = cross ? pts.find((p) => p.day === cross) : undefined;
  const todayInView = view.some((v) => v.i === todayIdx);

  const pick = (clientX: number) => {
    const el = box.current;
    if (!el || !view.length) return;
    const px = clientX - el.getBoundingClientRect().left;
    let best = view[0];
    for (const v of view)
      if (Math.abs(x(v.p) - px) < Math.abs(x(best.p) - px)) best = v;
    setSel(best.i);
  };

  const summary = ahead
    ? debtFree
      ? `You own more than you owe. Loans clear by ${monthYear(debtFree)}.`
      : today.owe > 0
        ? "You own more than you owe."
        : "You owe nothing on loans."
    : cross
      ? `At this pace, you'll own more than you owe from ${monthYear(cross)}.`
      : "At this pace, what you own doesn't catch up with your loans in the next 5 years.";

  return (
    <section
      aria-label={label}
      data-guide="net-worth"
      className="hero-card relative overflow-hidden rounded-[28px] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-hero-muted">
            {shown === todayIdx
              ? "Net worth"
              : cur.projected
                ? `Projected, ${monthYear(cur.day)}`
                : DAY.format(at(cur.day))}
          </p>
          <p className="tabular mt-1 break-words text-[2.125rem] font-semibold leading-tight tracking-tight">
            {signed(net)}
          </p>
          {shown === todayIdx && change !== null && change !== 0 && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-hero-chip px-2.5 py-1 text-xs font-medium">
              <span className={change > 0 ? "text-hero-accent" : "text-hero-danger"}>
                {change > 0 ? "▲" : "▼"} {formatINRCompact(Math.abs(change))}
              </span>
              <span className="text-hero-muted">since {DAY.format(at(first.day))}</span>
            </p>
          )}
        </div>
        {detailsHref ? (
          <Link
            href={detailsHref}
            aria-label="View net worth and holdings"
            className="press -mr-1 inline-flex min-h-10 shrink-0 items-center gap-0.5 rounded-full bg-hero-chip pl-3 pr-2 text-xs font-medium"
          >
            Details
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : (
          sel !== null &&
          shown !== todayIdx && (
            <button
              type="button"
              onClick={() => setSel(null)}
              className="press -mr-1 inline-flex min-h-10 shrink-0 items-center rounded-full bg-hero-chip px-3 text-xs font-medium"
            >
              Back to today
            </button>
          )
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        {(
          [
            ["You own", cur.own, "bg-hero-accent"],
            ["You owe", cur.owe, "bg-hero-danger"],
          ] as const
        ).map(([name, value, dot]) => (
          <div key={name} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs text-hero-muted">
              <span className={cn("size-2 rounded-full", dot)} aria-hidden />
              {name}
            </dt>
            <dd className="tabular mt-0.5 truncate text-base font-semibold">
              {formatINRCompact(value)}
            </dd>
          </div>
        ))}
      </dl>

      {points.length > 1 && (
        <>
          <div
            ref={box}
            className="relative -mx-1 mt-3 cursor-crosshair touch-pan-y select-none"
            style={{ height: H }}
            onClick={(e) => pick(e.clientX)}
            onPointerMove={(e) => e.pointerType === "mouse" && pick(e.clientX)}
            role="img"
            aria-label={`What you own and what you owe over time. ${summary}`}
          >
            <svg width={width} height={H} className="block overflow-visible">
              <defs>
                <linearGradient id="nw-own-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--hero-accent)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--hero-accent)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((f) => (
                <line
                  key={f}
                  x1={0}
                  x2={width}
                  y1={TOP + f * (H - TOP - BOTTOM)}
                  y2={TOP + f * (H - TOP - BOTTOM)}
                  stroke="var(--hero-grid)"
                />
              ))}
              <line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke="var(--hero-grid)" />
              {ownArea && <path d={ownArea} fill="url(#nw-own-fill)" />}
              {todayInView && hasProjection && (
                <line
                  x1={x(today)}
                  x2={x(today)}
                  y1={TOP - 4}
                  y2={y(0)}
                  stroke="var(--hero-muted)"
                  strokeOpacity={0.5}
                  strokeDasharray="2 3"
                />
              )}
              {past.length > 1 && (
                <>
                  <path d={line(past, "owe")} fill="none" stroke="var(--hero-danger)" strokeWidth={2} strokeLinejoin="round" />
                  <path d={line(past, "own")} fill="none" stroke="var(--hero-accent)" strokeWidth={2.5} strokeLinejoin="round" />
                </>
              )}
              {future.length > 1 && (
                <>
                  <path d={line(future, "owe")} fill="none" stroke="var(--hero-danger)" strokeWidth={2} strokeDasharray="5 4" strokeLinecap="round" />
                  <path d={line(future, "own")} fill="none" stroke="var(--hero-accent)" strokeWidth={2.5} strokeDasharray="5 4" strokeLinecap="round" />
                </>
              )}
              {crossPoint && (
                <circle
                  cx={x(crossPoint)}
                  cy={y(crossPoint.own)}
                  r={5}
                  fill="var(--hero)"
                  stroke="var(--hero-foreground)"
                  strokeWidth={2}
                />
              )}
              {shown !== todayIdx || !hasProjection ? (
                <>
                  <line x1={x(cur)} x2={x(cur)} y1={TOP - 4} y2={y(0)} stroke="var(--hero-foreground)" strokeOpacity={0.35} />
                  <circle cx={x(cur)} cy={y(cur.owe)} r={4} fill="var(--hero-danger)" stroke="var(--hero)" strokeWidth={2} />
                  <circle cx={x(cur)} cy={y(cur.own)} r={4.5} fill="var(--hero-accent)" stroke="var(--hero)" strokeWidth={2} />
                </>
              ) : (
                todayInView && (
                  <>
                    <circle cx={x(today)} cy={y(today.owe)} r={4} fill="var(--hero-danger)" stroke="var(--hero)" strokeWidth={2} />
                    <circle cx={x(today)} cy={y(today.own)} r={4.5} fill="var(--hero-accent)" stroke="var(--hero)" strokeWidth={2} />
                  </>
                )
              )}
            </svg>
            {crossPoint && (
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full bg-hero-accent px-2 py-0.5 text-[11px] font-semibold text-hero-on-accent"
                style={{
                  left: Math.min(width - 40, Math.max(40, x(crossPoint))),
                  top: y(crossPoint.own) - 8,
                }}
              >
                {monthYear(crossPoint.day)}
              </span>
            )}
            <div className="pointer-events-none absolute inset-x-1 bottom-0 h-4 text-[11px] text-hero-muted">
              {/* "Today" takes the left edge when history is still short. */}
              {todayInView && hasProjection && x(today) < 90 ? (
                <span className="absolute left-0">Today</span>
              ) : (
                <>
                  <span className="absolute left-0">{monthYear(pts[0].day)}</span>
                  {todayInView && hasProjection && x(today) < width - 90 && (
                    <span
                      className="absolute -translate-x-1/2"
                      style={{ left: x(today) }}
                    >
                      Today
                    </span>
                  )}
                </>
              )}
              <span className="absolute right-0">
                {monthYear(pts[pts.length - 1].day)}
              </span>
            </div>
          </div>

          {hasProjection && (
            <div
              role="group"
              aria-label="Chart range"
              className="mt-3 flex gap-1.5"
            >
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={range === r.id}
                  onClick={() => {
                    setRange(r.id);
                    setSel(null);
                  }}
                  className={cn(
                    "press min-h-9 rounded-full px-4 text-xs font-semibold",
                    range === r.id
                      ? "bg-hero-accent text-hero-on-accent"
                      : "bg-hero-chip text-hero-muted",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <p className="mt-4 text-sm font-medium">{summary}</p>
      {hasProjection && (
        <p className="mt-1 text-xs text-hero-muted">
          {monthlySip > 0
            ? `Dotted lines add your ${formatINR(monthlySip)} monthly SIPs, with no returns. Loans follow their EMIs.`
            : "Dotted lines show loans following their EMIs. Add SIPs on Budget to see what you own grow."}
        </p>
      )}
    </section>
  );
}
