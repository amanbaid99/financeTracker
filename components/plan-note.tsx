"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { savePlan } from "@/lib/plan-actions";

/**
 * Your own words, big, at the top of Status (owner, 22 Dec 2026): what you
 * want to see first every time you open the app. Tap it to change it.
 */
export function PlanNote({ text }: { text: string | null }) {
  const [editing, setEditing] = useState(false);
  const note = text?.trim() ?? "";
  return (
    <>
      {note ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label="Edit your note"
          className="press block w-full whitespace-pre-line break-words text-left text-2xl font-bold leading-tight tracking-tight lg:text-3xl"
        >
          {note}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="press inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"
        >
          <Plus className="size-4" aria-hidden />
          Write a note for the top
        </button>
      )}
      {editing && <NoteSheet text={note} onClose={() => setEditing(false)} />}
    </>
  );
}

function NoteSheet({ text, onClose }: { text: string; onClose: () => void }) {
  const [value, setValue] = useState(text);
  const { pending, run, errorText } = useRun(onClose);
  return (
    <Sheet title="Your note" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => savePlan(value));
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Shown big at the top</span>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="e.g. Spend less, save more"
            className="w-full rounded-lg border border-input bg-card px-3 py-2 text-base placeholder:text-muted-foreground sm:text-sm"
          />
          <span className="block text-xs text-muted-foreground">
            Keep it short. Leave it empty to remove it.
          </span>
        </label>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}
