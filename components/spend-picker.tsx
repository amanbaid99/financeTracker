"use client";

import { ChevronLeft } from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Button } from "@/components/ui/button";
import { formatDate, formatINR } from "@/lib/format";
import { addSpendsToSplitter } from "@/lib/splitter-actions";
import type { PickSpend } from "@/lib/splitter-data";
import { cn } from "@/lib/utils";

const PER_PAGE = 10;

/**
 * Your latest spends, 10 a page. Tap a spend to tick it (ticks stay across
 * pages), pick how it splits, then Add. Spends already in a ledger can't be
 * ticked again.
 */
export function SpendPicker({
  people,
  spends,
  to,
}: {
  people: { id: string; name: string }[];
  spends: PickSpend[];
  to: string | null;
}) {
  const router = useRouter();
  const [personId, setPersonId] = useState(
    people.find((p) => p.id === to)?.id ?? people[0]?.id ?? "",
  );
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [split, setSplit] = useState<"half" | "all_theirs">("half");
  const { pending, run, errorText } = useRun(() => router.push("/split"));
  const pages = Math.max(1, Math.ceil(spends.length / PER_PAGE));
  const shown = spends.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  const key = (s: PickSpend) => `${s.source}:${s.id}`;
  const chosen = spends.filter((s) => picked.has(key(s)));
  const total = chosen.reduce((t, s) => t + s.amount, 0);
  const theirs =
    split === "half"
      ? chosen.reduce((t, s) => t + Math.floor(s.amount / 2), 0)
      : total;
  const name = people.find((p) => p.id === personId)?.name ?? "them";
  const toggle = (s: PickSpend) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(key(s))) n.delete(key(s));
      else n.add(key(s));
      return n;
    });

  return (
    <main className="page-wide space-y-4 pb-40 lg:max-w-2xl">
      <NextLink
        href="/split"
        className="press -ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Splitter
      </NextLink>
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Add from your spends
      </h1>
      {people.length === 0 ? (
        <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
          Add someone in the Splitter first.
        </p>
      ) : spends.length === 0 ? (
        <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
          No card or UPI spends yet. They come in from your alert emails.
        </p>
      ) : (
        <>
          {people.length > 1 && (
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Add to</span>
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                className="min-h-11 w-full rounded-2xl bg-muted px-4 text-base"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="text-sm text-muted-foreground">
            Your latest {spends.length} spends. Tap the ones to add.
          </p>
          <ul
            aria-label="Your spends"
            className="divide-y rounded-2xl border bg-card px-4"
          >
            {shown.map((s) => {
              const on = picked.has(key(s));
              return (
                <li key={key(s)}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${s.name}, ${formatINR(s.amount)}, ${formatDate(s.date)}`}
                    disabled={!!s.inLedger}
                    onClick={() => toggle(s)}
                    className="flex min-h-16 w-full items-center gap-3 py-2 text-left disabled:opacity-60"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs",
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/50",
                      )}
                    >
                      {on || s.inLedger ? "✓" : ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base">{s.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {formatDate(s.date)} · {s.via}
                        {s.inLedger ? ` · Added to ${s.inLedger}` : ""}
                      </span>
                    </span>
                    <span className="tabular shrink-0 text-base font-medium">
                      {formatINR(s.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <nav
            aria-label="Pages"
            className="flex items-center justify-between gap-2"
          >
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Newer
            </Button>
            <span className="tabular text-sm text-muted-foreground">
              Page {page + 1} of {pages}
            </span>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={page >= pages - 1}
              onClick={() => setPage(page + 1)}
            >
              Older
            </Button>
          </nav>
        </>
      )}

      {chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:w-96 lg:px-0">
          <section
            aria-label="Add to the Splitter"
            className="space-y-3 rounded-3xl border bg-card p-4 shadow-lg"
          >
            <div
              role="radiogroup"
              aria-label="How it splits"
              className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1"
            >
              {(
                [
                  ["half", "Half each"],
                  ["all_theirs", `All ${name}'s`],
                ] as const
              ).map(([k, text]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={split === k}
                  onClick={() => setSplit(k)}
                  className={cn(
                    "min-h-9 rounded-full px-3 text-sm",
                    split === k
                      ? "bg-card font-medium shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {text}
                </button>
              ))}
            </div>
            <p className="tabular text-sm" data-testid="pick-summary">
              {chosen.length} {chosen.length === 1 ? "spend" : "spends"},{" "}
              {formatINR(total)}. {name} owes you {formatINR(theirs)}.
            </p>
            {errorText}
            <Button
              type="button"
              className="min-h-11 w-full"
              disabled={pending || !personId}
              onClick={() =>
                run(() =>
                  addSpendsToSplitter({
                    personId,
                    split,
                    spends: chosen.map((s) => ({ source: s.source, id: s.id })),
                  }),
                )
              }
            >
              {pending ? "Adding…" : `Add ${chosen.length} to ${name}`}
            </Button>
          </section>
        </div>
      )}
    </main>
  );
}
