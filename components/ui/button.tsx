import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[color,background-color,border-color,opacity,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:opacity-90",
        // Secondary look (Ascent): a surface-2 pill, no border.
        outline: "bg-muted text-foreground hover:opacity-80",
        ghost: "hover:bg-muted",
        secondary: "bg-muted text-foreground hover:opacity-80",
        destructive: "bg-danger text-white hover:opacity-90",
        // A delete's first tap: red words, no fill. The second tap is
        // "destructive".
        dangerGhost: "text-danger hover:bg-danger-soft",
        link: "text-primary underline-offset-4 hover:underline px-0",
      },
      size: {
        default: "h-11 px-4",
        // Looks small, but an invisible strip above and below makes the tap
        // area 44px tall, Apple's default.
        sm: "relative h-8 px-3.5 text-xs after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']",
        lg: "h-12 px-6 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
