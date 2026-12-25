"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import { addBudgetToBills } from "@/lib/salary-month-actions";

/**
 * Budget: put the budget on screen into Due this month in one go (every
 * line, plus Save and invest and Personal), to tick off on Status as you pay.
 */
export function BudgetToBills({ ideaId }: { ideaId: string | null }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<{ count: number; total: number } | null>(
    null,
  );
  const [error, setError] = useState("");

  if (done)
    return (
      <p className="text-sm text-muted-foreground lg:py-2.5" role="status">
        {done.count} bills ({formatINR(done.total)}) added to Due this month.{" "}
        <Link href="/cards" className="text-primary underline">
          See them
        </Link>
      </p>
    );
  return (
    <div className="space-y-2 lg:text-right">
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full lg:w-auto"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError("");
            try {
              const res = await addBudgetToBills(ideaId);
              if (res.ok) setDone({ count: res.count, total: res.total });
              else setError(res.error);
            } catch {
              setError("Couldn't add them. Try again.");
            }
          })
        }
      >
        {pending ? "Adding…" : "Add to Due this month"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
