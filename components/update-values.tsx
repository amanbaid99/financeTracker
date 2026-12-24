"use client";

import Link from "next/link";
import { RefreshCw, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { investmentTitle } from "@/components/investment-sheet";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { latestPrices, updateValues } from "@/lib/actions";
import { clearParam } from "@/lib/clear-param";
import { useQuickAction } from "@/components/quick-add";
import { formatDate, formatINR } from "@/lib/format";
import type { Investment } from "@/lib/tracker";
import { cn } from "@/lib/utils";

export interface UpdateItem {
  investment: Investment;
  /** Names of the goals it counts toward. */
  goals: string[];
}

/** Button that opens one panel to type in today's value of every investment. */
export function UpdateButton({
  items,
  autoOpen = false,
  showButton = true,
}: {
  items: UpdateItem[];
  /** Open straight away (from the + menu). */
  autoOpen?: boolean;
  showButton?: boolean;
}) {
  const [open, setOpen] = useState(autoOpen);
  const close = useCallback(() => {
    setOpen(false);
    clearParam("do");
  }, []);
  useQuickAction(
    "update",
    useCallback(() => setOpen(true), []),
  );
  return (
    <>
      {showButton && (
        <Button
          type="button"
          size="sm"
          className="w-full"
          onClick={() => setOpen(true)}
        >
          <RefreshCw /> Update amounts
        </Button>
      )}
      {open && <UpdateSheet items={items} onClose={close} />}
    </>
  );
}

function UpdateSheet({
  items,
  onClose,
}: {
  items: UpdateItem[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(items.map((x) => [x.investment.id, x.investment.value])),
  );
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  // Funds that can follow market prices: units and ISIN from a CAS import.
  const canPrice = items.some((x) => x.investment.isin && x.investment.units);
  const [pricing, startPricing] = useTransition();
  // Rows filled from prices, and the price date, until the owner saves.
  const [priced, setPriced] = useState<Set<string>>(new Set());
  const [priceNote, setPriceNote] = useState("");

  function fillPrices() {
    setError("");
    startPricing(async () => {
      const res = await latestPrices();
      if (!res.ok) return setError(res.error);
      setValues((s) => ({
        ...s,
        ...Object.fromEntries(res.updates.map((u) => [u.id, u.value])),
      }));
      setPriced(new Set(res.updates.map((u) => u.id)));
      const date = res.updates[0]?.date;
      setPriceNote(
        [
          res.updates.length
            ? `Filled ${res.updates.length} ${res.updates.length === 1 ? "fund" : "funds"} with prices of ${formatDate(date).replace(/ \d{4}$/, "")}. Check and save.`
            : "No new prices found.",
          res.skipped > 0 &&
            `${res.skipped} couldn't be priced: type ${res.skipped === 1 ? "it" : "them"} in.`,
        ]
          .filter(Boolean)
          .join(" "),
      );
    });
  }
  const changed = items.filter(
    (x) => (values[x.investment.id] ?? 0) !== x.investment.value,
  );

  function save() {
    setError("");
    start(async () => {
      const res = await updateValues(
        changed.map((x) => ({
          id: x.investment.id,
          value: values[x.investment.id] ?? 0,
        })),
      );
      if (!res.ok) return setError(res.error);
      router.refresh();
      onClose();
    });
  }

  return (
    <Sheet title="Update amounts" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed.length) save();
        }}
      >
        <p className="text-sm text-muted-foreground">
          Type in what each investment is worth today, or{" "}
          <Link href="/import" className="text-primary underline">
            import a statement
          </Link>{" "}
          instead.
        </p>
        {canPrice && (
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={pricing}
              onClick={fillPrices}
            >
              <TrendingUp />
              {pricing ? "Getting prices…" : "Fill funds with today's prices"}
            </Button>
            {priceNote && (
              <p className="text-xs text-muted-foreground" role="status">
                {priceNote}
              </p>
            )}
          </div>
        )}
        <ul className="divide-y">
          {items.map(({ investment: i, goals }) => {
            const title = investmentTitle(i);
            const dirty = (values[i.id] ?? 0) !== i.value;
            return (
              <li key={i.id} className="space-y-2 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {dirty
                        ? `${priced.has(i.id) ? "From price · " : ""}Was ${formatINR(i.value)}`
                        : goals.join(", ")}
                    </p>
                  </div>
                  <MoneyInput
                    className={cn(
                      "w-36 shrink-0",
                      dirty && "[&_input]:border-primary",
                    )}
                    aria-label={`${title} value today`}
                    value={values[i.id] ?? null}
                    onChange={(v) => setValues((s) => ({ ...s, [i.id]: v }))}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft p-2 text-sm text-danger"
          >
            {error}
          </p>
        )}
        {/* Sticks to the very bottom of the sheet, covering its padding too, so
            no rows show under the button. */}
        <div className="sticky bottom-[calc(-1.25rem-env(safe-area-inset-bottom))] -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom))] border-t bg-card px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
          <Button
            type="submit"
            className="w-full"
            disabled={pending || changed.length === 0}
          >
            {pending
              ? "Saving…"
              : changed.length
                ? `Save ${changed.length} change${changed.length === 1 ? "" : "s"}`
                : "Change an amount to save"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
