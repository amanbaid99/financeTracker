import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * An amount you can tap to change: a soft dotted underline instead of an
 * arrow or pencil. Totals and amounts you can't change stay plain.
 */
export const EDITABLE =
  "underline decoration-dotted decoration-[1.5px] decoration-muted-foreground/60 underline-offset-4";
