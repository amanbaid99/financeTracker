import { debtOverview } from "@/lib/loans";
import { monthYear } from "@/lib/goal-summary";
import Link from "next/link";
import {
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CreditCard,
  TriangleAlert,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { formatINRCompact } from "@/lib/format";
import { goalStatus } from "@/lib/goal-status";
import { focusGoals, type HomeTone } from "@/lib/home";
import type { TrackedGoal } from "@/lib/tracker";
import { cn } from "@/lib/utils";

const TONE: Record<
  HomeTone,
  { box: string; icon: string; Icon: typeof CircleCheck }
> = {
  success: { box: "bg-success-soft", icon: "text-success", Icon: CircleCheck },
  warning: {
    box: "bg-warning-soft",
    icon: "text-warning",
    Icon: TriangleAlert,
  },
  danger: { box: "bg-danger-soft", icon: "text-danger", Icon: CircleAlert },
};

/** A section title above its card, with a quiet link on the right. */
export function SectionHeader({
  id,
  title,
  href,
  link = "See all",
}: {
  id: string;
  title: string;
  href: string;
  link?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-1">
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex min-h-10 items-center gap-0.5 text-sm text-muted-foreground hover:text-foreground"
      >
        {link}
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

/** Am I okay? One line, plus how much there is to do. */
export function HomeStatus({
  tone,
  text,
  todo,
}: {
  tone: HomeTone;
  text: string;
  todo: number;
}) {
  const t = TONE[tone];
  return (
    <section
      aria-label="How you're doing"
      className={cn("flex items-start gap-3 rounded-3xl px-4 py-3.5", t.box)}
    >
      <t.Icon className={cn("mt-0.5 size-5 shrink-0", t.icon)} aria-hidden />
      <div className="min-w-0 space-y-0.5">
        <p className="break-words font-semibold">{text}</p>
        <p className="text-sm text-muted-foreground">
          {todo === 0
            ? "Nothing to do right now."
            : `${todo} ${todo === 1 ? "thing" : "things"} to do this month.`}
        </p>
      </div>
    </section>
  );
}

/** One line from the 1st of each month until last month's card bills are logged. */
export function CardBillNudge({
  missing,
  month,
}: {
  missing: number;
  month: string;
}) {
  const name = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${month}T00:00:00Z`));
  return (
    <Link
      href="/cards"
      className="press surface-card flex min-h-12 items-center gap-3 rounded-3xl border border-border/60 bg-card px-4 py-3 text-sm"
    >
      <CreditCard className="size-4 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1 font-medium">
        Log your {name} card {missing === 1 ? "bill" : "bills"}
        <span className="font-normal text-muted-foreground">
          {" "}
          · {missing} left
        </span>
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </Link>
  );
}

/** Top three goals with a few words each; the emergency fund in months. */
export function HomeGoals({
  goals,
  today,
  between,
  emergencyMonths,
}: {
  goals: TrackedGoal[];
  today: string;
  between: boolean;
  emergencyMonths: number | null;
}) {
  const focus = focusGoals(goals, today);
  if (!goals.length)
    return (
      <section
        data-guide="home-focus"
        className="space-y-2 rounded-2xl border bg-card p-4"
      >
        <h2 className="font-semibold">What are you saving for?</h2>
        <p className="text-sm text-muted-foreground">
          Add a goal to give your money a direction.
        </p>
        <Link
          href="/goals/new"
          className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-primary"
        >
          Add your first goal
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </section>
    );
  if (!focus.length)
    return (
      <Link
        href="/goals"
        data-guide="home-focus"
        className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border bg-card px-4 text-sm"
      >
        <span>Every goal is covered.</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    );
  return (
    <section
      aria-labelledby="home-goals"
      data-guide="home-focus"
      className="space-y-2"
    >
      <SectionHeader id="home-goals" title="Focus goals" href="/goals" />
      <ul className="surface-card divide-y divide-border/70 rounded-3xl border border-border/60 bg-card px-4">
        {focus.map((g) => {
          const s = goalStatus(g, today, between);
          const short = g.cover?.short ?? 0;
          const right =
            s.tone === "success" || s.tone === "muted" || short <= 0
              ? s.label
              : `${formatINRCompact(short)} short`;
          const detail =
            g.type === "emergency_fund" && emergencyMonths !== null
              ? `Covers ${emergencyMonths} ${emergencyMonths === 1 ? "month" : "months"} of costs`
              : `${formatINRCompact(g.current)} of ${formatINRCompact(g.futureTarget)}`;
          return (
            <li key={g.id}>
              <Link
                href={`/goals?open=${encodeURIComponent(g.id)}`}
                className="press block space-y-2 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-sm font-medium">
                    {g.name}
                  </h3>
                  <span
                    className={cn(
                      "shrink-0 text-xs",
                      s.tone === "danger"
                        ? "text-danger"
                        : s.tone === "warning"
                          ? "text-warning"
                          : s.tone === "success"
                            ? "text-success"
                            : "text-muted-foreground",
                    )}
                  >
                    {right}
                  </span>
                </div>
                <Progress
                  value={g.progress * 100}
                  label={`${g.name} progress`}
                  className="h-1.5"
                />
                <p className="tabular text-xs text-muted-foreground">
                  {detail}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A visual schedule projection, separate from the recorded debt used in net worth. */
export function HomeDebt({
  loans,
  today,
}: {
  loans: import("@/lib/loans").Loan[];
  today: string;
}) {
  const d = debtOverview(loans, today);
  if (!d) return null;
  return (
    <section aria-labelledby="home-debt-h" className="space-y-2">
      <SectionHeader
        id="home-debt-h"
        title="Debt repayment"
        href="/assets#owe-h"
        link="View loans"
      />
      <div className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4">
      {d.progress !== null ? (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="tabular text-2xl font-semibold">
              {Math.round(d.progress * 100)}% repaid
            </p>
            <span className="text-xs text-muted-foreground">Estimated</span>
          </div>
          <Progress
            value={d.progress * 100}
            label="Estimated debt repayment progress"
            className="h-2.5"
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Progress unavailable</p>
      )}
      <p className="text-xs text-muted-foreground">
        {d.scheduledPayoff
          ? "Estimated payoff reached"
          : d.debtFree
            ? `Estimated debt-free ${monthYear(d.debtFree)}`
            : "Payoff estimate unavailable"}
      </p>
      </div>
    </section>
  );
}
