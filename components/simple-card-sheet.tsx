"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "@/components/sheet";
import { Field } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/money-input";
import { saveCard, deleteCard } from "@/lib/cards-actions";
import type { Card } from "@/lib/cards";
import {
  CARD_COLOR_KEYS,
  cardColor,
  cardFaceStyle,
  type CardColor,
} from "@/lib/card-colors";
import { cn } from "@/lib/utils";

export function SimpleCardSheet({
  card,
  index = 0,
  onClose,
  onSaved,
}: {
  card: Card | null;
  /** The card's place in your list, for its colour until you pick one. */
  index?: number;
  onClose: () => void;
  onSaved: (id?: string) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(card?.label ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [fee, setFee] = useState(card?.annualFee ?? 0);
  const [year, setYear] = useState(card?.yearStart ?? "");
  const [day, setDay] = useState(card?.statementDay?.toString() ?? "");
  const [due, setDue] = useState(card?.dueDay?.toString() ?? "");
  const [color, setColor] = useState<CardColor>(cardColor(card?.color, index));
  const [last4, setLast4] = useState(card?.last4 ?? "");
  const [addon, setAddon] = useState(card?.addonLast4 ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function save() {
    start(async () => {
      setError("");
      try {
        const res = await saveCard({
          id: card?.id ?? null,
          label: name,
          annualFee: fee,
          yearStart: year || null,
          statementDay: day ? Number(day) : null,
          dueDay: due ? Number(due) : null,
          color,
          last4: last4 || null,
          addonLast4: addon || null,
          rewards: card?.rewards ?? null,
          benefits: card?.benefits ?? [],
        });
        if (!res.ok) {
          setError(res.error ?? "Couldn't save card.");
          return;
        }
        router.refresh();
        onSaved(res.id);
        onClose();
      } catch {
        setError("Couldn't save. Try again.");
      }
    });
  }
  return (
    <Sheet title={card ? "Edit card" : "Add a card"} onClose={onClose}>
      <fieldset disabled={pending} className="space-y-4">
        <Field label="Card name">
          <Input
            aria-label="Card name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
          />
        </Field>
        <Field label="Annual fee">
          <MoneyInput
            aria-label="Annual fee"
            value={fee}
            onChange={(v) => setFee(v ?? 0)}
          />
        </Field>
        <Field
          label="Card year starts"
          hint="Used for annual spend and fee-waiver tracking."
        >
          <Input
            type="date"
            aria-label="Card year starts"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bill day">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              aria-label="Bill day"
              placeholder="e.g. 20"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </Field>
          <Field label="Due day">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              aria-label="Due day"
              placeholder="e.g. 8"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>
        </div>
        <Field
          label="Last 4 digits"
          hint="Matches bank alert emails to this card."
        >
          <Input
            inputMode="numeric"
            aria-label="Last 4 digits"
            placeholder="e.g. 1234"
            maxLength={4}
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <Field
          label="Add-on card, last 4 digits (optional)"
          hint="Spends on an add-on card count towards this card."
        >
          <Input
            inputMode="numeric"
            aria-label="Add-on card, last 4 digits"
            placeholder="e.g. 5678"
            maxLength={4}
            value={addon}
            onChange={(e) => setAddon(e.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <div className="space-y-2">
          <p className="text-sm font-medium">Card colour</p>
          <div
            className="flex flex-wrap gap-2"
            role="radiogroup"
            aria-label="Card colour"
          >
            {CARD_COLOR_KEYS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                style={cardFaceStyle(c)}
                className={cn(
                  "size-11 rounded-full ring-offset-2 ring-offset-background",
                  color === c && "ring-2 ring-primary",
                )}
              />
            ))}
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button
          type="button"
          className="w-full"
          disabled={!name.trim() || pending}
          onClick={save}
        >
          {pending ? "Saving…" : "Save card"}
        </Button>
        {card && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "dangerGhost"}
            className="w-full"
            disabled={pending}
            onClick={() => {
              // Two taps, like every other delete in the app.
              if (!confirmDelete) return setConfirmDelete(true);
              start(async () => {
                try {
                  const r = await deleteCard(card.id);
                  if (!r.ok) {
                    setError(r.error ?? "Couldn't delete card.");
                    return;
                  }
                  onClose();
                  router.replace("/cards");
                  router.refresh();
                } catch {
                  setError("Couldn't delete. Try again.");
                }
              });
            }}
          >
            {confirmDelete
              ? "Tap again to delete card and bills"
              : "Delete card"}
          </Button>
        )}
      </fieldset>
    </Sheet>
  );
}
