"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveCardEmi } from "@/lib/card-emi-actions";
import type { CardEmiView } from "@/lib/card-emis";
import type { Card } from "@/lib/cards";
import { formatDate, formatINR } from "@/lib/format";
import type { Loan } from "@/lib/loans";
import { deleteLoan } from "@/lib/loans-actions";
import { EDITABLE, cn } from "@/lib/utils";

/**
 * EMIs running on this card: what's billed so far and the principal still
 * inside the outstanding. Status leaves that part out of Overall.
 */
export function CardEmis({
  card,
  emis,
  today,
}: {
  card: Card;
  emis: CardEmiView[];
  today: string;
}) {
  const [editing, setEditing] = useState<Loan | null | undefined>(undefined);
  return (
    <section aria-labelledby="emis-title" className="space-y-2">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 id="emis-title" className="text-lg font-bold tracking-tight">
          EMIs
        </h2>
        <Button
          size="sm"
          variant="ghost"
          className="min-h-11"
          aria-label={`Add an EMI on ${card.label}`}
          onClick={() => setEditing(null)}
        >
          <Plus className="size-4" aria-hidden />
          Add
        </Button>
      </div>
      <div className="surface-card rounded-3xl border border-border/60 bg-card px-4">
        {emis.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No EMIs on this card.
          </p>
        ) : (
          <ul className="divide-y" aria-label="EMIs on this card">
            {emis.map((v) => (
              <li key={v.loan.id}>
                <button
                  type="button"
                  onClick={() => setEditing(v.loan)}
                  aria-label={`Edit ${v.loan.name} EMI`}
                  className="press flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium">
                      {v.loan.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatINR(v.loan.emi ?? 0)} a month · {v.billed} of{" "}
                      {v.total} billed
                      {v.nextOn && ` · Next ${formatDate(v.nextOn)}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span
                      className={cn(
                        "tabular block text-sm font-semibold",
                        EDITABLE,
                      )}
                    >
                      {formatINR(v.ahead)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      not billed
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editing !== undefined && (
        <CardEmiSheet
          card={card}
          loan={editing}
          today={today}
          onClose={() => setEditing(undefined)}
        />
      )}
    </section>
  );
}

function CardEmiSheet({
  card,
  loan,
  today,
  onClose,
}: {
  card: Card;
  loan: Loan | null;
  today: string;
  onClose: () => void;
}) {
  const [name, setName] = useState(loan?.name ?? "");
  const [amount, setAmount] = useState<number | null>(loan?.principal ?? null);
  const [months, setMonths] = useState(
    loan?.totalEmis ? String(loan.totalEmis) : "",
  );
  const [emi, setEmi] = useState<number | null>(loan?.emi ?? null);
  const [firstEmi, setFirstEmi] = useState(loan?.firstEmi ?? today);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, run, errorText } = useRun(onClose);

  return (
    <Sheet title={loan ? "Edit EMI" : "Add an EMI"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveCardEmi({
              id: loan?.id,
              cardId: card.id,
              name,
              amount: amount ?? 0,
              months: Number(months) || 0,
              emi: emi ?? 0,
              firstEmi,
            }),
          );
        }}
      >
        <Field label="What it's for" htmlFor="e-name">
          <Input
            id="e-name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </Field>
        <Field label="Amount" htmlFor="e-amount">
          <MoneyInput
            id="e-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="EMI amount" htmlFor="e-emi" hint="In whole rupees">
            <MoneyInput id="e-emi" value={emi} onChange={setEmi} required />
          </Field>
          <Field label="Months" htmlFor="e-months">
            <Input
              id="e-months"
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              required
            />
          </Field>
        </div>
        <Field label="First EMI date" htmlFor="e-first">
          <Input
            id="e-first"
            type="date"
            value={firstEmi}
            onChange={(e) => setFirstEmi(e.target.value)}
            required
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          Copy these from your bank&apos;s EMI details. Status leaves the part
          not billed yet out of Overall, and net worth counts it as debt.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {loan && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "dangerGhost"}
            size="sm"
            className="min-h-11 w-full"
            disabled={pending}
            onClick={() =>
              confirmDelete
                ? run(() => deleteLoan(loan.id))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Tap again to delete" : "Delete EMI"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}
