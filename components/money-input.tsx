"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const fmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Rupee input that shows Indian digit grouping (1,20,000) as you type. */
export function MoneyInput({
  value,
  onChange,
  className,
  inputClassName,
  id,
  name,
  placeholder = "0",
  required,
  "aria-label": ariaLabel,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  className?: string;
  /** Extra classes on the input itself, e.g. text-right. */
  inputClassName?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  required?: boolean;
  "aria-label"?: string;
}) {
  // Keep the editing text separate so parents that normalise null to 0 do not
  // immediately refill a cleared field. The controlled value wins on blur.
  const [draft, setDraft] = React.useState<string | null>(null);
  const display = draft ?? (value == null ? "" : fmt.format(value));
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        ₹
      </span>
      <input
        id={id}
        name={name}
        inputMode="numeric"
        autoComplete="off"
        required={required}
        aria-label={ariaLabel}
        placeholder={placeholder}
        className={cn(
          "tabular h-12 w-full min-w-0 rounded-2xl border border-transparent bg-muted pl-8.5 pr-4 text-base focus-visible:border-foreground placeholder:text-muted-foreground",
          inputClassName,
        )}
        value={display}
        onFocus={(e) => {
          setDraft(value == null ? "" : fmt.format(value));
          if (value === 0) e.currentTarget.select();
        }}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^\d]/g, "");
          const amount = digits === "" ? null : Math.min(Number(digits), 1e13);
          setDraft(amount === null ? "" : fmt.format(amount));
          onChange(amount);
        }}
      />
    </div>
  );
}
