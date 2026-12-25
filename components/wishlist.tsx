"use client";

import {
  Check,
  ChevronRight,
  Meh,
  ThumbsDown,
  ThumbsUp,
  Plus,
  ShoppingBag,
  Target,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatINR } from "@/lib/format";
import {
  daysWaited,
  goalFromWant,
  personalMonths,
  READY_DAYS,
  wantDetail,
  wishlistGroups,
  wishlistNudge,
  wishlistTotals,
  WANT_CATEGORIES,
  wantAdvice,
  type MindItem,
  type WantAdvice,
  type WantCategory,
} from "@/lib/mind";
import {
  addMindItem,
  saveMindItem,
  setMindStatus,
  setMindWorth,
} from "@/lib/mind-actions";
import { cn } from "@/lib/utils";

/**
 * The Wishlist tab (owner, 22 Dec 2026): figures on top, then wants split
 * into Ready to plan (waited a month or more) and Cooling off, then Past
 * wants. Nothing changes your goals or budget until you make one a goal
 * and save that goal.
 */
export function Wishlist({
  items,
  personal,
  today,
}: {
  items: MindItem[];
  /** Personal a month from your budget, to size a want's price. */
  personal: number;
  today: string;
}) {
  const [sheet, setSheet] = useState<MindItem | "new" | null>(null);
  const openNew = () => setSheet("new");
  const { ready, cooling, past } = wishlistGroups(items, today);
  const totals = wishlistTotals(items, personal);
  const nudge = wishlistNudge(items, today);
  const toRate = past.filter(
    (i) => i.status === "handled" && i.worth === null,
  ).length;
  const row = (item: MindItem) => (
    <WantRow
      key={item.id}
      item={item}
      detail={wantDetail(item, personal, today)}
      advice={wantAdvice(
        { ...item, days: daysWaited(item, today) },
        items,
        personal,
      )}
      onOpen={() => setSheet(item)}
    />
  );

  return (
    <main className="page-wide space-y-6">
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">Wishlist</h1>

      {/* Phone: one column. Laptop: the figures and past wants on the left,
          the wants on the right. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <section
            aria-label="About your wishlist"
            className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
          >
            {totals.count === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing on your wishlist yet. When you catch yourself wanting
                something, add it here.
              </p>
            ) : (
              <div>
                <p className="tabular text-3xl font-semibold tracking-tight">
                  {formatINR(totals.total)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[
                    totals.count === 1 ? "1 want" : `${totals.count} wants`,
                    totals.size &&
                      totals.size.charAt(0).toLowerCase() +
                        totals.size.slice(1),
                    totals.unpriced > 0 &&
                      (totals.unpriced === totals.count
                        ? "no prices yet"
                        : `${totals.unpriced} without a price`),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            )}
            {nudge && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-primary/5 p-3">
                <p className="min-w-0 flex-1 text-sm">{nudge.text}</p>
                <Link
                  href={goalFromWant(nudge.item)}
                  className={buttonVariants({ size: "sm", variant: "outline" })}
                >
                  <Target aria-hidden /> Make it a goal
                </Link>
              </div>
            )}
            <Button
              type="button"
              variant={nudge ? "outline" : "default"}
              className="min-h-11 w-full"
              onClick={openNew}
            >
              <Plus aria-hidden /> Add a want
            </Button>
          </section>

          {past.length > 0 && (
            <details className="px-1 text-sm max-lg:order-2">
              <summary className="press min-h-11 cursor-pointer py-2 text-muted-foreground">
                Past wants ({past.length}){toRate > 0 && ` · ${toRate} to rate`}
              </summary>
              <ul className="divide-y">
                {past.map((item) => (
                  <PastRow key={item.id} item={item} />
                ))}
              </ul>
            </details>
          )}
        </div>
        <div className="min-w-0 space-y-6 empty:hidden max-lg:order-1">
          {ready.length > 0 && (
            <Group
              title="Ready to plan"
              hint="You've wanted these for a month or more."
            >
              {ready.map(row)}
            </Group>
          )}
          {cooling.length > 0 && (
            <Group
              title="Cooling off"
              hint={`Wants under ${READY_DAYS} days old. Many fade on their own; the ones that stay move up.`}
            >
              {cooling.map(row)}
            </Group>
          )}
        </div>
      </div>

      {sheet && (
        <WantSheet
          item={sheet === "new" ? null : sheet}
          items={items}
          today={today}
          personal={personal}
          onClose={() => setSheet(null)}
        />
      )}
    </main>
  );
}

function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  const id = `wish-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <div className="px-1">
        <h2 id={id} className="text-lg font-bold tracking-tight">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <ul className="surface-card divide-y rounded-3xl border border-border/60 bg-card px-4">
        {children}
      </ul>
    </section>
  );
}

function WantRow({
  item,
  detail,
  advice,
  onOpen,
}: {
  item: MindItem;
  detail: string;
  advice: WantAdvice | null;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="press flex w-full items-center gap-2 py-3 text-left"
      >
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="flex items-baseline justify-between gap-2">
            <span className="break-words text-sm font-medium">{item.text}</span>
            {item.price ? (
              <span className="tabular shrink-0 text-sm">
                {formatINR(item.price)}
              </span>
            ) : null}
          </span>
          <span className="block break-words text-xs text-muted-foreground">
            {detail}
          </span>
          {advice && advice.verdict !== "mixed" && (
            <span
              className={cn(
                "block text-xs font-medium",
                advice.verdict === "yes" ? "text-success" : "text-danger",
              )}
            >
              {advice.verdict === "yes"
                ? "Past you: likely worth it"
                : "Past you: maybe skip"}
            </span>
          )}
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </button>
    </li>
  );
}

function PastRow({ item }: { item: MindItem }) {
  const { pending, run, errorText } = useRun();
  const [changing, setChanging] = useState(false);
  const bought = item.status === "handled";
  const askWorth = bought && (item.worth === null || changing);
  const label =
    item.status === "goal"
      ? "Made a goal"
      : item.status === "skipped"
        ? "Skipped"
        : item.worth === true
          ? "Bought · worth it"
          : item.worth === false
            ? "Bought · not worth it"
            : "Bought · was it worth it?";
  const rate = (worth: boolean) =>
    run(async () => {
      const res = await setMindWorth({ id: item.id, worth });
      if (res.ok) setChanging(false);
      return res;
    });
  return (
    <li className="space-y-2 py-2">
      <div className="flex items-center gap-3">
        {item.status === "goal" ? (
          <Target className="size-4 shrink-0 text-primary" aria-hidden />
        ) : item.status === "skipped" ? (
          <X className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <Check className="size-4 shrink-0 text-success" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-muted-foreground">
            {item.text}
          </span>
          {bought && item.worth !== null && !changing ? (
            <button
              type="button"
              className="press text-xs text-muted-foreground underline underline-offset-2"
              aria-label={`${label}. Change answer for ${item.text}`}
              onClick={() => setChanging(true)}
            >
              {label}
            </button>
          ) : (
            <span className="block text-xs text-muted-foreground">{label}</span>
          )}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          aria-label={`Put back: ${item.text}`}
          onClick={() =>
            run(() => setMindStatus({ id: item.id, status: "open" }))
          }
        >
          <Undo2 aria-hidden /> Put back
        </Button>
      </div>
      {askWorth && (
        <div
          role="group"
          aria-label={`Was ${item.text} worth it?`}
          className="grid grid-cols-2 gap-2 pl-7"
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => rate(true)}
          >
            <ThumbsUp aria-hidden /> Worth it
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => rate(false)}
          >
            <ThumbsDown aria-hidden /> Not worth it
          </Button>
        </div>
      )}
      {errorText}
    </li>
  );
}

function WantSheet({
  item,
  items,
  today,
  personal,
  onClose,
}: {
  item: MindItem | null;
  items: MindItem[];
  today: string;
  personal: number;
  onClose: () => void;
}) {
  const [text, setText] = useState(item?.text ?? "");
  const [price, setPrice] = useState<number | null>(item?.price ?? null);
  const [category, setCategory] = useState<WantCategory | null>(
    item?.category ?? null,
  );
  const [step, setStep] = useState<"edit" | "worth">("edit");
  const saved = useRun(onClose);
  const done = useRun(onClose);
  const pending = saved.pending || done.pending;
  const value = {
    text,
    kind: "want" as const,
    category: category ?? undefined,
    price: price && price > 0 ? price : null,
    fix: null,
  };
  const sizing = personalMonths(value.price, personal);
  const advice = category
    ? wantAdvice(
        {
          category,
          price: value.price,
          days: item ? daysWaited(item, today) : 0,
        },
        items.filter((i) => i.id !== item?.id),
        personal,
      )
    : null;

  if (item && step === "worth")
    return (
      <Sheet title="Was it worth it?" onClose={onClose}>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Your answers teach the wishlist what&apos;s worth buying next time.
            You can change it later in Past wants.
          </p>
          {done.errorText}
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [true, "Worth it", ThumbsUp],
                [false, "Not worth it", ThumbsDown],
              ] as const
            ).map(([worth, label, Icon]) => (
              <Button
                key={label}
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={pending}
                onClick={() =>
                  done.run(() =>
                    setMindStatus({ id: item.id, status: "handled", worth }),
                  )
                }
              >
                <Icon aria-hidden /> {label}
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              done.run(() =>
                setMindStatus({ id: item.id, status: "handled", worth: null }),
              )
            }
          >
            <Meh aria-hidden /> Not sure yet
          </Button>
        </div>
      </Sheet>
    );

  return (
    <Sheet
      title={item ? "Edit want" : "Add to your wishlist"}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          saved.run(() =>
            item
              ? saveMindItem({ id: item.id, item: value })
              : addMindItem(value),
          );
        }}
      >
        <Field label="What do you want?" htmlFor="wish-text">
          <Input
            id="wish-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            placeholder="e.g. Electric guitar"
            required
          />
        </Field>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">What kind of thing?</legend>
          <div className="flex flex-wrap gap-2">
            {WANT_CATEGORIES.map((c) => (
              <label
                key={c.id}
                className={cn(
                  "press inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  category === c.id
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="wish-category"
                  value={c.id}
                  checked={category === c.id}
                  onChange={() => setCategory(c.id)}
                  className="sr-only"
                  required
                />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          label="Rough price (optional)"
          htmlFor="wish-price"
          hint={sizing ?? "Leave it blank if you don't know."}
        >
          <MoneyInput id="wish-price" value={price} onChange={setPrice} />
        </Field>
        {advice && (
          <div
            role="note"
            aria-label="What your past buys say"
            className={cn(
              "space-y-1 rounded-2xl p-3 text-sm",
              advice.verdict === "yes"
                ? "bg-success-soft"
                : advice.verdict === "no"
                  ? "bg-danger-soft"
                  : "bg-muted",
            )}
          >
            <p className="font-medium">{advice.headline}</p>
            {advice.lines.map((line) => (
              <p key={line} className="text-muted-foreground">
                {line}
              </p>
            ))}
          </div>
        )}
        {saved.errorText}
        {done.errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {saved.pending ? "Saving…" : "Save"}
        </Button>
      </form>
      {item && (
        <div className="mt-6 space-y-2 border-t pt-4">
          <p className="text-sm font-medium">Done with it?</p>
          <Link
            href={goalFromWant({ ...item, text, price: value.price })}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "min-h-11 w-full",
            )}
          >
            <Target aria-hidden /> Make it a goal
          </Link>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => setStep("worth")}
            >
              <ShoppingBag aria-hidden /> Bought it
            </Button>
            <Button
              type="button"
              variant="dangerGhost"
              className="min-h-11"
              disabled={pending}
              onClick={() =>
                done.run(() =>
                  setMindStatus({ id: item.id, status: "skipped" }),
                )
              }
            >
              {done.pending ? "Saving…" : "Don't want it"}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
