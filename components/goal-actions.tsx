"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { GoalForm } from "@/components/goal-form";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { deleteGoal } from "@/lib/actions";
import type { TrackedGoal } from "@/lib/tracker";

export function EditGoalButton({
  goal,
  today,
  className,
}: {
  goal: TrackedGoal;
  today: string;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        onClick={() => setOpen(true)}
      >
        <Pencil /> Edit goal
      </Button>
      {open && (
        <Sheet title="Edit goal" onClose={close}>
          <GoalForm
            goal={goal}
            today={today}
            onSaved={() => {
              router.refresh();
              close();
            }}
          />
          {/* Delete lives here, not on the card (owner, 24 Dec 2026). */}
          <div className="mt-4 border-t pt-4">
            <DeleteGoalButton id={goal.id} loanId={goal.loanId} />
          </div>
        </Sheet>
      )}
    </>
  );
}

export function DeleteGoalButton({
  id,
  loanId,
}: {
  id: string;
  loanId?: string | null;
}) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant={confirm ? "destructive" : "dangerGhost"}
        size="sm"
        disabled={pending}
        onClick={() => {
          if (!confirm) return setConfirm(true);
          start(async () => {
            const res = await deleteGoal(id);
            if (res.ok) {
              router.replace("/goals");
              router.refresh();
            }
          });
        }}
      >
        {confirm ? "Tap again to delete this goal" : "Delete goal"}
      </Button>
      {confirm && (
        <p className="text-xs text-muted-foreground">
          Its investments stay; they&apos;re just unlinked.{" "}
          {loanId &&
            "The loan remains active. To record repayment or foreclosure, tap the loan under What you owe."}
        </p>
      )}
    </div>
  );
}
