"use client";

import {
  Check,
  ChevronRight,
  Plus,
  ShoppingBag,
  Target,
  Undo2,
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
  goalFromWant,
  personalMonths,
  READY_DAYS,
  wantDetail,
  wishlistGroups,
  wishlistNudge,
  wishlistTotals,
  type MindItem,
} from "@/lib/mind";
import {
  addMindItem,
  deleteMindItem,
  saveMindItem,
  setMindStatus,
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
  const row = (item: MindItem) => (
    <WantRow
      key={item.id}
      item={item}
      detail={wantDetail(item, personal, today)}
      onOpen={() => setSheet(item)}
    />
  );

  return (
    <main className="space-y-6 lg:max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Wishlist</h1>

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
                  totals.size.charAt(0).toLowerCase() + totals.size.slice(1),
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

      {past.length > 0 && (
        <details className="px-1 text-sm">
          <summary className="press min-h-11 cursor-pointer py-2 text-muted-foreground">
            Past wants ({past.length})
          </summary>
          <ul className="divide-y">
            {past.map((item) => (
              <PastRow key={item.id} item={item} />
            ))}
          </ul>
        </details>
      )}

      {sheet && (
        <WantSheet
          item={sheet === "new" ? null : sheet}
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
        <h2 id={id} className="text-lg font-semibold">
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
  onOpen,
}: {
  item: MindItem;
  detail: string;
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
  const goal = item.status === "goal";
  return (
    <li className="flex items-center gap-3 py-2">
      {goal ? (
        <Target className="size-4 shrink-0 text-primary" aria-hidden />
      ) : (
        <Check className="size-4 shrink-0 text-success" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-muted-foreground">
          {item.text}
        </span>
        <span className="block text-xs text-muted-foreground">
          {goal ? "Made a goal" : "Bought"}
        </span>
        {errorText}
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
    </li>
  );
}

function WantSheet({
  item,
  personal,
  onClose,
}: {
  item: MindItem | null;
  personal: number;
  onClose: () => void;
}) {
  const [text, setText] = useState(item?.text ?? "");
  const [price, setPrice] = useState<number | null>(item?.price ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saved = useRun(onClose);
  const bought = useRun(onClose);
  const deleted = useRun(onClose);
  const pending = saved.pending || bought.pending || deleted.pending;
  const value = {
    text,
    kind: "want" as const,
    price: price && price > 0 ? price : null,
    fix: null,
  };
  const sizing = personalMonths(value.price, personal);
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
        <Field
          label="Rough price (optional)"
          htmlFor="wish-price"
          hint={sizing ?? "Leave it blank if you don't know."}
        >
          <MoneyInput id="wish-price" value={price} onChange={setPrice} />
        </Field>
        {saved.errorText}
        {bought.errorText}
        {deleted.errorText}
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
              onClick={() =>
                bought.run(() =>
                  setMindStatus({ id: item.id, status: "handled" }),
                )
              }
            >
              <ShoppingBag aria-hidden />{" "}
              {bought.pending ? "Saving…" : "Bought it"}
            </Button>
            <Button
              type="button"
              variant={confirmDelete ? "destructive" : "dangerGhost"}
              className="min-h-11"
              disabled={pending}
              onClick={() =>
                confirmDelete
                  ? deleted.run(() => deleteMindItem({ id: item.id }))
                  : setConfirmDelete(true)
              }
            >
              {confirmDelete ? "Tap again to remove" : "Don't want it"}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
