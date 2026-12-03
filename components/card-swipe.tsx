"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";

/**
 * Swipe the card left for the next card, right for the previous one. The
 * card follows your finger a little; a short or mostly up-down drag does
 * nothing, so the page still scrolls.
 */
export function CardSwipe({
  prevId,
  nextId,
  children,
}: {
  prevId: string | null;
  nextId: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const start = useRef<{ x: number; y: number } | null>(null);
  const [dx, setDx] = useState(0);
  if (!prevId && !nextId) return <>{children}</>;

  return (
    <div
      style={{
        touchAction: "pan-y",
        transform: dx ? `translateX(${dx / 3}px)` : undefined,
        transition: dx ? "none" : "transform 200ms ease-out",
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        start.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchMove={(e) => {
        if (!start.current) return;
        const t = e.touches[0];
        const x = t.clientX - start.current.x;
        const y = t.clientY - start.current.y;
        if (Math.abs(x) > Math.abs(y)) setDx(x);
      }}
      onTouchEnd={(e) => {
        const s = start.current;
        start.current = null;
        setDx(0);
        if (!s) return;
        const t = e.changedTouches[0];
        const x = t.clientX - s.x;
        const y = t.clientY - s.y;
        if (Math.abs(x) < 60 || Math.abs(x) < Math.abs(y) * 1.5) return;
        const to = x < 0 ? nextId : prevId;
        if (to) router.replace(`/cards/${to}`);
      }}
      onTouchCancel={() => {
        start.current = null;
        setDx(0);
      }}
    >
      {children}
    </div>
  );
}
