"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { payBillFromBank } from "@/lib/bank-actions";
import { setBillPaid } from "@/lib/cards-actions";
import { markEmiPaid, undoEmiPaid } from "@/lib/loans-actions";
import { setMoneyItemDone } from "@/lib/money-item-actions";
import { Check } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/format";
import { monthYear } from "@/lib/goal-summary";
import { cn } from "@/lib/utils";

export type Payment =
  | { kind: "bill"; id: string; label: string; amount: number }
  | { kind: "emi"; id: string; date: string; label: string }
  | { kind: "item"; id: string; label: string; received?: boolean };
type Result = { ok: boolean; error?: string; balance?: number };
const PaymentContext = createContext<{
  pending: boolean;
  pay: (payment: Payment) => void;
} | null>(null);

/**
 * Payments confirm with a toast, which survives the paid row leaving. With a
 * bank balance saved, a paid card bill's toast also offers "Also take ₹X off
 * bank" (nothing changes unless it's tapped).
 */
export function CreditPaymentProvider({
  hasBank = false,
  children,
}: {
  hasBank?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, after: (result: Result) => void) =>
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
        after(result);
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
          secondary:
            p.kind === "bill" && hasBank && p.amount > 0
              ? {
                  label: `Also take ${formatINR(p.amount)} off bank`,
                  onClick: () => fromBank(p.id),
                }
              : undefined,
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
  const fromBank = (billId: string) =>
    run(
      () => payBillFromBank({ billId }),
      (r) =>
        toast({
          text: `Bank balance is now ${formatINR(r.balance ?? 0)}.`,
          tone: "success",
          action: {
            label: "Undo",
            onClick: () =>
              run(
                () => payBillFromBank({ billId, undo: true }),
                () => toast({ text: "Bank balance put back." }),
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
    return <span className="w-9 shrink-0 pointer-coarse:hidden" aria-hidden />;
  // On a phone the row is swiped instead (SwipeToPay), so the tick only stays
  // for screen readers there.
  return (
    <button
      type="button"
      className="press group relative z-10 -mr-2 inline-flex size-11 pointer-coarse:sr-only shrink-0 items-center justify-center rounded-full disabled:opacity-50"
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

/** A plain "Paid" button that shows on every screen (the home bills sheet). */
export function PaidButton({ payment }: { payment: Payment }) {
  const ctx = useContext(PaymentContext);
  if (!ctx) throw new Error("Credit payments need their provider");
  return (
    <button
      type="button"
      className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium hover:border-primary disabled:opacity-50"
      disabled={ctx.pending}
      aria-label={`Mark ${payment.label} paid`}
      onClick={() => ctx.pay(payment)}
    >
      <Check className="size-4" strokeWidth={3} aria-hidden />
      Paid
    </button>
  );
}

/**
 * A Debit row you swipe left to mark paid, like a mail app. A short drag
 * springs back; past about a third of the row it pays, and the toast offers
 * Undo. Mouse drags are ignored (the tick shows on laptops instead).
 */
export function SwipeToPay({
  payment,
  className,
  children,
}: {
  payment: Payment;
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = useContext(PaymentContext);
  if (!ctx) throw new Error("Credit payments need their provider");
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const canSwipe = !emiPaidFrom(payment);
  const { pending } = ctx;

  // A failed payment leaves the row in place: slide it back when it ends.
  const [wasPending, setWasPending] = useState(pending);
  if (wasPending !== pending) {
    setWasPending(pending);
    if (!pending) setDx(0);
  }

  const end = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d?.on) return;
    const width = rowRef.current?.offsetWidth ?? 320;
    if (-dx > Math.min(120, width * 0.35) && !pending) {
      setDx(-width);
      navigator.vibrate?.(10);
      ctx.pay(payment);
    } else setDx(0);
  };

  return (
    <li className="relative overflow-hidden">
      {dx < 0 && (
        <div
          aria-hidden
          className="absolute inset-y-1 inset-x-0 flex items-center justify-end gap-1.5 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          <Check className="size-4" strokeWidth={3} />
          Paid
        </div>
      )}
      <div
        ref={rowRef}
        className={cn(
          "relative bg-card",
          canSwipe && "touch-pan-y",
          !dragging && "transition-transform duration-200 ease-out",
          className,
        )}
        style={dx ? { transform: `translateX(${dx}px)` } : undefined}
        onPointerDown={(e) => {
          swiped.current = false;
          if (!canSwipe || pending || e.pointerType === "mouse") return;
          drag.current = { x: e.clientX, y: e.clientY, on: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const mx = e.clientX - d.x;
          const my = e.clientY - d.y;
          if (!d.on) {
            if (Math.abs(my) > 10) drag.current = null;
            else if (mx < -10 && Math.abs(mx) > Math.abs(my) * 1.5) {
              d.on = true;
              swiped.current = true;
              setDragging(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }
            return;
          }
          setDx(Math.min(0, mx));
        }}
        onPointerUp={end}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
          setDx(0);
        }}
        onClickCapture={(e) => {
          // The tap that ends a swipe doesn't also open the edit form.
          if (swiped.current) {
            e.preventDefault();
            e.stopPropagation();
            swiped.current = false;
          }
        }}
      >
        {children}
      </div>
    </li>
  );
}
