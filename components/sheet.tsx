"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

const noop = () => () => {};

/** A native modal keeps focus inside and makes the page behind it inert. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Drag the grabber down to close; let go early and it springs back.
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const onDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { y: e.clientY, dy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (panelRef.current) panelRef.current.style.transition = "none";
  };
  const onDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const panel = panelRef.current;
    if (!d || !panel) return;
    d.dy = Math.max(0, e.clientY - d.y);
    panel.style.transform = `translateY(${d.dy}px)`;
  };
  const onDragEnd = () => {
    const d = drag.current;
    const panel = panelRef.current;
    drag.current = null;
    if (!d || !panel) return;
    panel.style.transition = "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    if (d.dy > Math.min(140, panel.offsetHeight * 0.25)) {
      panel.style.transform = "translateY(100%)";
      setTimeout(onClose, 180);
    } else panel.style.transform = "";
  };
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  useEffect(() => {
    const panel = dialog.current;
    if (!mounted || !panel) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.showModal();
    const input = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
      ),
    ).find(
      (el) =>
        el.getClientRects().length > 0 &&
        getComputedStyle(el).visibility !== "hidden",
    );
    // On a phone, focusing an input opens the keyboard over the sheet before
    // you've seen it. Focus the sheet itself there; tap a box to type.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const target = touch
      ? panel.querySelector<HTMLElement>("[data-sheet-panel]")
      : (input ?? panel.querySelector<HTMLElement>("button"));
    target?.focus({ preventScroll: true });
    // Keep the sheet in the space above the on-screen keyboard.
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv) return;
      panel.style.height = `${vv.height}px`;
      panel.style.top = `${vv.offsetTop}px`;
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      panel.close();
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [mounted]);
  if (!mounted) return null;

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        // Portalled child sheets still bubble React events to their parent.
        if (
          event.target instanceof Element &&
          event.target.closest("dialog") !== event.currentTarget
        )
          return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter(
          (el) =>
            el.tabIndex >= 0 &&
            el.getClientRects().length > 0 &&
            getComputedStyle(el).visibility !== "hidden",
        );
        const first = controls[0];
        const last = controls.at(-1);
        if (!first) {
          event.preventDefault();
          return;
        }
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            !controls.includes(document.activeElement as HTMLElement))
        ) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none items-end justify-center border-0 bg-transparent p-0 text-foreground open:flex backdrop:bg-transparent sm:items-center"
    >
      <div
        className="sheet-backdrop absolute inset-0 bg-[rgb(10_10_10/0.4)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        data-sheet-panel
        tabIndex={-1}
        className="sheet-panel relative max-h-[94%] outline-none w-full overflow-y-auto overscroll-contain rounded-t-[2rem] bg-card px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2 shadow-xl sm:max-w-lg sm:rounded-[2rem] sm:pt-5"
      >
        <div
          className="-mx-5 flex h-6 cursor-grab touch-none items-center justify-center sm:hidden"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          aria-hidden
        >
          <div className="h-1.5 w-10 rounded-full bg-border" />
        </div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground hover:opacity-80"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <h2
          id={id}
          className="mb-4 text-2xl font-bold leading-tight tracking-tight"
        >
          {title}
        </h2>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
