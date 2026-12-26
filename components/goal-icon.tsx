import {
  Car,
  GraduationCap,
  Heart,
  Home,
  Landmark,
  type LucideIcon,
  Palmtree,
  PiggyBank,
  Plane,
  Receipt,
  ShieldCheck,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  house_down_payment: Home,
  vehicle: Car,
  education: GraduationCap,
  wedding: Heart,
  travel: Plane,
  retirement: Palmtree,
  emergency_fund: ShieldCheck,
  // A loan's row on Budget (loans aren't goals).
  loan: Landmark,
  bills_fund: Receipt,
  savings_fund: PiggyBank,
  custom: Target,
};

/** A chart colour per goal type, for the tinted icon. */
const SLOTS: Record<string, number> = {
  house_down_payment: 1,
  vehicle: 2,
  education: 7,
  wedding: 5,
  travel: 1,
  retirement: 3,
  emergency_fund: 6,
  loan: 2,
  bills_fund: 4,
  savings_fund: 5,
  custom: 7,
};

export function GoalIcon({
  type,
  className,
  tinted = false,
}: {
  type: string;
  className?: string;
  /** A soft square in the type's chart colour, like the holdings on Goals. */
  tinted?: boolean;
}) {
  const Icon = ICONS[type] ?? Target;
  if (tinted) {
    const colour = `var(--series-${SLOTS[type] ?? 7})`;
    return (
      <span
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-2xl",
          className,
        )}
        style={{
          background: `color-mix(in srgb, ${colour} 16%, transparent)`,
          color: colour,
        }}
        aria-hidden
      >
        <Icon className="size-[18px]" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary",
        className,
      )}
      aria-hidden
    >
      <Icon className="size-5" />
    </span>
  );
}
