import { ChevronDown } from "lucide-react";
import { formatDate, formatINR } from "@/lib/format";
import type { DueItem } from "@/lib/due-this-month";

/** Days in the month `today` is in. */
const daysInMonth = (today: string) => {
  const [y, m] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

/**
 * The one number on Budget: what your plan leaves you to spend this month,
 * and how it's worked out. A plan figure, not a live balance.
 */
export function BudgetHero({
  salary,
  fixed,
  future,
  personal,
  today,
}: {
  salary: number;
  fixed: number;
  future: number;
  personal: number;
  today: string;
}) {
  const perDay = Math.floor(personal / daysInMonth(today));
  const left = salary - fixed - future - personal;
  const row = (label: string, value: string, strong = false) => (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className={strong ? "font-medium" : "text-hero-muted"}>{label}</dt>
      <dd className={`tabular ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
  return (
    <section aria-label="For you this month" className="hero-card rounded-[28px] p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-hero-muted">
        For you this month
      </p>
      <p className="tabular mt-2 break-words text-[2.5rem] font-semibold leading-none tracking-tight">
        {formatINR(personal)}
      </p>
      <p className="mt-2 text-sm text-hero-muted">
        About {formatINR(perDay)} a day for personal spending.
      </p>
      <details className="group mt-4 border-t border-white/10 pt-3 text-sm">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
          How this is worked out
          <ChevronDown
            className="size-4 transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <dl className="mt-1">
          {row("Take-home", formatINR(salary))}
          {row("Fixed costs and EMIs", `−${formatINR(fixed)}`)}
          {row("Save & invest", `−${formatINR(future)}`)}
          {left !== 0 &&
            row(
              left > 0 ? "Not given a place yet" : "Over your income",
              `${left > 0 ? "−" : "+"}${formatINR(Math.abs(left))}`,
            )}
          <div className="mt-1 border-t border-white/10">
            {row("For you", formatINR(personal), true)}
          </div>
        </dl>
        <p className="mt-2 text-xs text-hero-muted">
          From your saved budget, not your bank balance.
        </p>
      </details>
    </section>
  );
}

/** EMIs, card bills and bills fund payments from today to the month's end. */
export function DueThisMonth({ items }: { items: DueItem[] }) {
  if (!items.length) return null;
  const total = items.reduce((s, i) => s + i.amount, 0);
  return (
    <section aria-labelledby="due-h" className="space-y-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id="due-h" className="text-base font-semibold">
          Due this month
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {formatINR(total)}
        </span>
      </div>
      <ul className="surface-card divide-y divide-border/70 rounded-3xl border border-border/60 bg-card px-4">
        {items.map((i) => (
          <li key={i.key} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium">{i.name}</p>
              <p className="text-xs text-muted-foreground">
                {i.kind} · {formatDate(i.date).replace(/ \d{4}$/, "")}
              </p>
            </div>
            <p className="tabular shrink-0 text-sm font-semibold">
              {formatINR(i.amount)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
