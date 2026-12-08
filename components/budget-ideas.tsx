"use client";

import { Lightbulb, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adoptBudgetIdea,
  createBudgetIdea,
  deleteBudgetIdea,
  renameBudgetIdea,
} from "@/lib/budget-idea-actions";
import { formatINR } from "@/lib/format";
import type { SimpleBudget } from "@/lib/simple-budget";
import { cn } from "@/lib/utils";

export interface IdeaSummary {
  id: string;
  name: string;
}

const PAGE = "/goals/budget";

/**
 * Budget ideas: what-if copies of the budget. The chips switch between your
 * budget and each idea; edits to an idea never touch the budget until you
 * press Use this budget.
 */
export function BudgetIdeas({
  ideas,
  active,
  shown,
  personal,
  budgetPersonal,
}: {
  ideas: IdeaSummary[];
  /** The idea on screen, or null for your budget. */
  active: IdeaSummary | null;
  /** The budget on screen: a new idea starts as a copy of it. */
  shown: SimpleBudget;
  /** Personal a month in the idea, and in your budget. */
  personal: number;
  budgetPersonal: number;
}) {
  const [sheet, setSheet] = useState<"new" | "edit" | null>(null);
  const close = () => setSheet(null);
  const diff = personal - budgetPersonal;
  return (
    <>
      <nav
        aria-label="Budget ideas"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
      >
        <Chip href={PAGE} on={!active}>
          Your budget
        </Chip>
        {ideas.map((i) => (
          <Chip
            key={i.id}
            href={`${PAGE}?idea=${i.id}`}
            on={active?.id === i.id}
          >
            {i.name}
          </Chip>
        ))}
        <button
          type="button"
          onClick={() => setSheet("new")}
          className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-dashed px-4 text-sm font-medium text-primary"
        >
          <Plus className="size-4" aria-hidden />
          New idea
        </button>
      </nav>

      {active && (
        <section
          aria-label="About this idea"
          className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-4"
        >
          <div className="flex items-start gap-3">
            <Lightbulb
              className="mt-0.5 size-5 shrink-0 text-primary"
              aria-hidden
            />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">
                Just an idea. Changes here don&apos;t touch your budget.
              </p>
              <p className="mt-0.5 text-muted-foreground">
                {diff === 0
                  ? "Personal is the same as in your budget."
                  : `Personal is ${formatINR(Math.abs(diff))} ${diff > 0 ? "more" : "less"} a month than in your budget.`}
              </p>
            </div>
          </div>
          <IdeaActions idea={active} onEdit={() => setSheet("edit")} />
        </section>
      )}

      {sheet === "new" && (
        <NewIdeaSheet shown={shown} fromIdea={active} onClose={close} />
      )}
      {sheet === "edit" && active && (
        <EditIdeaSheet idea={active} onClose={close} />
      )}
    </>
  );
}

function Chip({
  href,
  on,
  children,
}: {
  href: string;
  on: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      replace
      aria-current={on ? "page" : undefined}
      className={cn(
        "press inline-flex min-h-11 max-w-[60vw] shrink-0 items-center rounded-full border px-4 text-sm font-medium",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-foreground",
      )}
    >
      <span className="truncate">{children}</span>
    </Link>
  );
}

function IdeaActions({
  idea,
  onEdit,
}: {
  idea: IdeaSummary;
  onEdit: () => void;
}) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const { pending, run, errorText } = useRun(() => router.replace(PAGE));
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Button
          type="button"
          className="min-h-11 flex-1"
          variant={confirm ? "default" : "outline"}
          disabled={pending}
          onClick={() =>
            confirm
              ? run(() => adoptBudgetIdea({ id: idea.id }))
              : setConfirm(true)
          }
        >
          {pending
            ? "Saving…"
            : confirm
              ? "Tap again to replace your budget"
              : "Use this budget"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          disabled={pending}
          onClick={onEdit}
        >
          Rename
        </Button>
      </div>
      {errorText}
    </div>
  );
}

function NewIdeaSheet({
  shown,
  fromIdea,
  onClose,
}: {
  shown: SimpleBudget;
  fromIdea: IdeaSummary | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const { pending, run, errorText } = useRun((id) => {
    onClose();
    if (id) router.replace(`${PAGE}?idea=${id}`, { scroll: false });
  });
  return (
    <Sheet title="New idea" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createBudgetIdea({ name, budget: shown }));
        }}
      >
        <Field label="Name" htmlFor="idea-name">
          <Input
            id="idea-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="e.g. New job, Move out"
            required
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          Starts as a copy of {fromIdea ? `“${fromIdea.name}”` : "your budget"}.
          Change anything, your budget stays as it is.
        </p>
        {errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Sheet>
  );
}

function EditIdeaSheet({
  idea,
  onClose,
}: {
  idea: IdeaSummary;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(idea.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const renamed = useRun(onClose);
  const deleted = useRun(() => {
    onClose();
    router.replace(PAGE, { scroll: false });
  });
  const pending = renamed.pending || deleted.pending;
  return (
    <Sheet title="Rename idea" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          renamed.run(() => renameBudgetIdea({ id: idea.id, name }));
        }}
      >
        <Field label="Name" htmlFor="idea-rename">
          <Input
            id="idea-rename"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
          />
        </Field>
        {renamed.errorText}
        {deleted.errorText}
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {renamed.pending ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          variant={confirmDelete ? "destructive" : "ghost"}
          size="sm"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={() =>
            confirmDelete
              ? deleted.run(() => deleteBudgetIdea({ id: idea.id }))
              : setConfirmDelete(true)
          }
        >
          {confirmDelete ? "Tap again to delete this idea" : "Delete idea"}
        </Button>
      </form>
    </Sheet>
  );
}
