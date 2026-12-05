"use client";

import { createContext, useContext, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setBillPaid } from "@/lib/cards-actions";
import { markEmiPaid, undoEmiPaid } from "@/lib/loans-actions";
import { setMoneyItemDone } from "@/lib/money-item-actions";
import { Check } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { todayIST } from "@/lib/dates";
import { monthYear } from "@/lib/goal-summary";

export type Payment =
  | { kind: "bill"; id: string; label: string }
  | { kind: "emi"; id: string; date: string; label: string }
  | { kind: "item"; id: string; label: string; received?: boolean };
type Result = { ok: boolean; error?: string };
const PaymentContext = createContext<{
  pending: boolean;
  pay: (payment: Payment) => void;
} | null>(null);

/** Payments confirm with a toast, which survives the paid row leaving. */
export function CreditPaymentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, after: () => void) =>
    start(async () => {
      try {
        const result = await fn();
        if (!result.ok) {
          toast({
            text: result.error ?? "Could not save. Try again.",
            tone: "danger",
          });
          return;
        }
        after();
        router.refresh();
      } catch {
        toast({
          text: "Could not save. Check your connection and try again.",
          tone: "danger",
        });
      }
    });
  const pay = (p: Payment) =>
    run(
      () =>
        p.kind === "bill"
          ? setBillPaid({ id: p.id, paid: true })
          : p.kind === "item"
            ? setMoneyItemDone({ id: p.id, done: true })
            : markEmiPaid({ loanId: p.id, dueDate: p.date }),
      () =>
        toast({
          text: `${p.label} marked ${p.kind === "item" && p.received ? "received" : "paid"}.`,
          tone: "success",
          action: {
            label: "Undo",
            onClick: () =>
              run(
                () =>
                  p.kind === "bill"
                    ? setBillPaid({ id: p.id, paid: false })
                    : p.kind === "item"
                      ? setMoneyItemDone({ id: p.id, done: false })
                      : undoEmiPaid({ loanId: p.id, dueDate: p.date }),
                () => toast({ text: "Undone." }),
              ),
          },
        }),
    );
  return (
    <PaymentContext.Provider value={{ pending, pay }}>
      {children}
    </PaymentContext.Provider>
  );
}

/** "Mark paid from 1 Jan" for an EMI whose month hasn't started, else null. */
export function emiPaidFrom(payment: Payment): string | null {
  if (payment.kind !== "emi" || todayIST() >= `${payment.date.slice(0, 7)}-01`)
    return null;
  return `Mark paid from 1 ${monthYear(payment.date).split(" ")[0]}`;
}

/** A small round tick: tap to mark a bill, EMI or item paid. */
export function CreditPaymentButton({ payment }: { payment: Payment }) {
  const ctx = useContext(PaymentContext);
  if (!ctx) throw new Error("Credit payments need their provider");
  // An EMI can be marked paid from the 1st of the month it's due.
  // Until then the hint sits under the EMI's name (emiPaidFrom) and this keeps
  // the tick's space, so amounts line up with the total.
  if (emiPaidFrom(payment))
    return <span className="w-9 shrink-0" aria-hidden />;
  return (
    <button
      type="button"
      className="press group relative z-10 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50"
      disabled={ctx.pending}
      aria-label={`Mark ${payment.label} ${payment.kind === "item" && payment.received ? "received" : "paid"}`}
      title="Mark paid"
      onClick={() => ctx.pay(payment)}
    >
      <span className="inline-flex size-7 items-center justify-center rounded-full border-2 border-border text-muted-foreground/50 transition-colors group-hover:border-primary group-hover:text-primary group-active:border-primary group-active:bg-primary group-active:text-primary-foreground">
        <Check className="size-4" strokeWidth={3} aria-hidden />
      </span>
    </button>
  );
}
