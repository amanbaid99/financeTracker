import Link from "next/link";
import {
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CreditCard,
  TriangleAlert,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { formatINR, formatINRCompact, pct } from "@/lib/format";
import { GoalIcon } from "@/components/goal-icon";
import { focusGoals, type HomeTone } from "@/lib/home";
import { goalStatus } from "@/lib/goal-status";
import type { Card, MilestoneState } from "@/lib/cards";
import { milestoneLabel } from "@/lib/milestone-label";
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

/** Am I okay? One slim line, with a count when there's something to do. */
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
      className={cn("flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5", t.box)}
    >
      <t.Icon className={cn("size-4 shrink-0", t.icon)} aria-hidden />
      <p className="min-w-0 flex-1 break-words text-sm font-medium">{text}</p>
      {todo > 0 && (
        <span className="shrink-0 rounded-full bg-card/70 px-2 py-0.5 text-xs font-medium">
          {todo} to do
        </span>
      )}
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

/** Every unfinished goal with its progress; the emergency fund in months. */
export function HomeGoals({
  goals,
  today,
  emergencyMonths,
}: {
  goals: TrackedGoal[];
  today: string;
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
      <SectionHeader id="home-goals" title="Your goals" href="/goals" />
      <ul className="surface-card divide-y divide-border/70 rounded-3xl border border-border/60 bg-card px-4">
        {focus.map((g) => {
          const detail =
            g.type === "emergency_fund" && emergencyMonths !== null
              ? `Covers ${emergencyMonths} ${emergencyMonths === 1 ? "month" : "months"} of costs`
              : `${formatINRCompact(g.current)} of ${formatINRCompact(g.futureTarget)}`;
          return (
            <li key={g.id}>
              <Link
                href={`/goals?open=${encodeURIComponent(g.id)}`}
                className="press flex items-center gap-3 py-3"
              >
                <GoalIcon type={g.type} className="size-10 rounded-2xl" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="min-w-0 break-words text-sm font-medium">
                      {g.name}
                      {(() => {
                        const st = goalStatus(g, today);
                        return st.tone === "warning" || st.tone === "danger" ? (
                          <span
                            className={cn(
                              "ml-2 rounded-full px-2 py-0.5 text-xs font-medium",
                              st.tone === "danger"
                                ? "bg-danger-soft text-danger"
                                : "bg-warning-soft text-warning",
                            )}
                          >
                            {st.label}
                          </span>
                        ) : null;
                      })()}
                    </h3>
                    <span className="tabular shrink-0 text-sm font-semibold">
                      {g.progress > 0 && g.progress < 0.0001
                        ? "<0.01%"
                        : pct(
                            g.progress,
                            g.progress > 0 && g.progress < 0.01 ? 2 : 0,
                          )}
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
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Your SIPs in one line, with a way into Budget to change them. */
export function HomeSips({
  assigned,
  left,
  over,
  goals,
  included,
}: {
  assigned: number;
  left: number;
  over: number;
  goals: number;
  included: boolean;
}) {
  return (
    <section aria-labelledby="home-sips" className="space-y-2">
      <SectionHeader
        id="home-sips"
        title="Your SIPs"
        href="/goals/budget#sips"
        link="Edit SIPs"
      />
      <div className="surface-card space-y-1 rounded-3xl border border-border/60 bg-card px-4 py-3">
        {assigned > 0 ? (
          <>
            <p className="tabular text-sm font-medium">
              {formatINR(assigned)} a month into {goals}{" "}
              {goals === 1 ? "goal" : "goals"}
            </p>
            <p
              className={cn(
                "tabular text-xs",
                over > 0
                  ? "text-danger"
                  : left > 0
                    ? "text-warning"
                    : "text-muted-foreground",
              )}
            >
              {over > 0
                ? `${formatINR(over)} over your budget`
                : left > 0
                  ? `${formatINR(left)} left to allocate`
                  : included
                    ? "All your saving is allocated."
                    : "A draft: not counted in goals yet."}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            No SIPs planned yet. Set an amount for each goal in Budget.
          </p>
        )}
      </div>
    </section>
  );
}

/** One open milestone per card: how far along, and what's left. */
export function HomeMilestones({
  items,
}: {
  items: { card: Card; state: MilestoneState }[];
}) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="home-milestones" className="space-y-2">
      <SectionHeader id="home-milestones" title="Card milestones" href="/cards" />
      <ul className="surface-card divide-y divide-border/70 rounded-3xl border border-border/60 bg-card px-4">
        {items.map(({ card, state }) => (
          <li key={card.id}>
            <Link
              href={`/cards?open=${encodeURIComponent(card.id)}`}
              className="press block space-y-1.5 py-3"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="min-w-0 break-words text-sm font-medium">
                  {card.label}
                </h3>
                <span className="tabular shrink-0 text-sm font-semibold">
                  {pct(state.progress)}
                </span>
              </div>
              <Progress
                value={state.progress * 100}
                tone={state.status === "behind" ? "warning" : "neutral"}
                label={`${card.label} milestone progress`}
                className="h-1.5"
              />
              <p className="tabular text-xs text-muted-foreground">
                {milestoneLabel(state)} · {formatINR(state.remaining)} to go
                {state.daysLeft !== null
                  ? ` · ${state.daysLeft} ${state.daysLeft === 1 ? "day" : "days"} left`
                  : ""}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
