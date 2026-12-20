"use client";

import { Check, CloudRain, Plus, Sparkles, Target, Undo2 } from "lucide-react";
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
  personalMonths,
  sortMind,
  type MindItem,
  type MindKind,
} from "@/lib/mind";
import {
  addMindItem,
  deleteMindItem,
  saveMindItem,
  setMindStatus,
} from "@/lib/mind-actions";
import { cn } from "@/lib/utils";

/**
 * On my mind, on Goals: money worries, written down so you can stop
 * carrying them around.
 */
export function OnMyMind({ items }: { items: MindItem[] }) {
  return (
    <MindList
      kind="worry"
      items={items}
      personal={0}
      title="On my mind"
      empty="A money worry that keeps coming back? Write it here and let it go."
    />
  );
}

/**
 * The Wishlist tab's list: things you want. Nothing here changes your goals
 * or budget until you make one a goal (and save that goal).
 */
export function WishlistItems({
  items,
  personal,
}: {
  items: MindItem[];
  /** Personal a month from your budget, to size a want's price. */
  personal: number;
}) {
  return (
    <MindList
      kind="want"
      items={items}
      personal={personal}
      title="Things you want"
      empty="Something you keep thinking of buying or doing? Add it here."
    />
  );
}

function MindList({
  kind,
  items,
  personal,
  title,
  empty,
}: {
  kind: MindKind;
  items: MindItem[];
  personal: number;
  title: string;
  empty: string;
}) {
  const [sheet, setSheet] = useState<MindItem | "new" | null>(null);
  const close = () => setSheet(null);
  const { open, done } = sortMind(items.filter((i) => i.kind === kind));
  const id = `mind-${kind}-h`;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-primary"
          onClick={() => setSheet("new")}
        >
          <Plus aria-hidden /> Add
        </Button>
      </div>
      <div className="surface-card rounded-3xl border border-border/60 bg-card px-4 py-2">
        {open.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y">
            {open.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSheet(item)}
                  className="press flex w-full items-start gap-3 py-3 text-left"
                >
                  <KindIcon kind={item.kind} />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="break-words text-sm font-medium">
                        {item.text}
                      </span>
                      {item.price ? (
                        <span className="tabular shrink-0 text-sm">
                          {formatINR(item.price)}
                        </span>
                      ) : null}
                    </span>
                    <Detail item={item} personal={personal} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {done.length > 0 && (
          <details className="border-t py-2 text-sm">
            <summary className="press min-h-11 cursor-pointer py-2 text-muted-foreground">
              Dealt with ({done.length})
            </summary>
            <ul className="divide-y">
              {done.map((item) => (
                <DoneRow key={item.id} item={item} />
              ))}
            </ul>
          </details>
        )}
      </div>
      {sheet && (
        <ItemSheet
          kind={kind}
          item={sheet === "new" ? null : sheet}
          personal={personal}
          onClose={close}
        />
      )}
    </section>
  );
}

function KindIcon({ kind }: { kind: MindKind }) {
  const Icon = kind === "want" ? Sparkles : CloudRain;
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full",
        kind === "want"
          ? "bg-primary-soft text-primary"
          : "bg-muted text-muted-foreground",
      )}
      aria-hidden
    >
      <Icon className="size-4" />
    </span>
  );
}

function Detail({ item, personal }: { item: MindItem; personal: number }) {
  const text =
    item.kind === "want"
      ? (personalMonths(item.price, personal) ??
        (item.price ? "" : "No price yet"))
      : item.fix
        ? `What would fix it: ${item.fix}`
        : "No fix written yet";
  return (
    <span className="block break-words text-xs text-muted-foreground">
      {text}
    </span>
  );
}

function DoneRow({ item }: { item: MindItem }) {
  const { pending, run, errorText } = useRun();
  return (
    <li className="flex items-center gap-3 py-2">
      {item.status === "goal" ? (
        <Target className="size-4 shrink-0 text-primary" aria-hidden />
      ) : (
        <Check className="size-4 shrink-0 text-success" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-muted-foreground">
          {item.text}
        </span>
        <span className="block text-xs text-muted-foreground">
          {item.status === "goal" ? "Made a goal" : "Handled"}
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

function ItemSheet({
  kind,
  item,
  personal,
  onClose,
}: {
  kind: MindKind;
  item: MindItem | null;
  personal: number;
  onClose: () => void;
}) {
  const [text, setText] = useState(item?.text ?? "");
  const [price, setPrice] = useState<number | null>(item?.price ?? null);
  const [fix, setFix] = useState(item?.fix ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saved = useRun(onClose);
  const handled = useRun(onClose);
  const deleted = useRun(onClose);
  const pending = saved.pending || handled.pending || deleted.pending;
  const value = {
    text,
    kind,
    price: price && price > 0 ? price : null,
    fix: fix.trim() || null,
  };
  const sizing = kind === "want" ? personalMonths(value.price, personal) : null;
  // "Make it a goal" opens a new goal with the name and price filled in.
  const goalHref =
    item && kind === "want"
      ? `/goals/new?${new URLSearchParams({
          name: text.trim().slice(0, 60),
          ...(value.price ? { target: String(value.price) } : {}),
          from: item.id,
        })}`
      : null;
  return (
    <Sheet
      title={
        kind === "want"
          ? item
            ? "Wishlist"
            : "Add to your wishlist"
          : item
            ? "On my mind"
            : "Add to On my mind"
      }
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
        <Field
          label={kind === "want" ? "What do you want?" : "What's on your mind"}
          htmlFor="mind-text"
        >
          <Input
            id="mind-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            placeholder={
              kind === "want"
                ? "e.g. Electric guitar"
                : "e.g. What if I lose my job"
            }
            required
          />
        </Field>
        {kind === "want" ? (
          <Field
            label="Rough price (optional)"
            htmlFor="mind-price"
            hint={sizing ?? "Leave it blank if you don't know."}
          >
            <MoneyInput id="mind-price" value={price} onChange={setPrice} />
          </Field>
        ) : (
          <Field
            label="What would fix it (optional)"
            htmlFor="mind-fix"
            hint="Often it's one number, like 6 months of costs saved."
          >
            <Input
              id="mind-fix"
              value={fix}
              onChange={(e) => setFix(e.target.value)}
              maxLength={300}
            />
          </Field>
        )}
        {saved.errorText}
        {handled.errorText}
        {deleted.errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {saved.pending ? "Saving…" : "Save"}
        </Button>
        {item && (
          <div className="grid grid-cols-2 gap-2">
            {goalHref ? (
              <Link
                href={goalHref}
                className={buttonVariants({ variant: "outline" })}
              >
                <Target aria-hidden /> Make it a goal
              </Link>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className={cn(!goalHref && "col-span-2")}
              disabled={pending}
              onClick={() =>
                handled.run(() =>
                  setMindStatus({ id: item.id, status: "handled" }),
                )
              }
            >
              <Check aria-hidden /> {handled.pending ? "Saving…" : "Handled"}
            </Button>
          </div>
        )}
        {item && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "dangerGhost"}
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? deleted.run(() => deleteMindItem({ id: item.id }))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Tap again to let it go" : "Let it go"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}
