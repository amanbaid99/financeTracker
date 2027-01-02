import {
  Banknote,
  Car,
  CreditCard,
  Dumbbell,
  Fuel,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  type LucideIcon,
  PiggyBank,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  TrendingUp,
  Tv,
  Users,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react";
import type { LineKind } from "@/lib/simple-budget";
import { cn } from "@/lib/utils";

/**
 * An icon for a Budget line from its name (owner, 29 Dec 2026), so lines
 * read at a glance. The first match wins; with none, the line's type.
 */
const ICONS = {
  banknote: Banknote,
  car: Car,
  card: CreditCard,
  gym: Dumbbell,
  fuel: Fuel,
  school: GraduationCap,
  health: HeartPulse,
  home: Home,
  bank: Landmark,
  piggy: PiggyBank,
  receipt: Receipt,
  shield: ShieldCheck,
  cart: ShoppingCart,
  phone: Smartphone,
  trend: TrendingUp,
  tv: Tv,
  people: Users,
  wallet: Wallet,
  wifi: Wifi,
  bolt: Zap,
} satisfies Record<string, LucideIcon>;
type IconKey = keyof typeof ICONS;

const BY_NAME: [RegExp, IconKey][] = [
  [/rent|house|home|flat|maintenance|society/, "home"],
  [/grocer|food|kitchen|vegetable|milk/, "cart"],
  [/utilit|electric|power|water|gas\b|bill/, "bolt"],
  [/phone|mobile|recharge/, "phone"],
  [/internet|wifi|broadband|fibre|fiber/, "wifi"],
  [/credit card|\bcard\b/, "card"],
  [/\bemi\b|loan/, "bank"],
  [/insurance|premium|\blic\b|policy/, "shield"],
  [/petrol|diesel|fuel/, "fuel"],
  [/car\b|cab|uber|ola|transport|metro|commute|travel/, "car"],
  [/school|fee|tuition|course|class/, "school"],
  [/gym|fitness|yoga|sport/, "gym"],
  [/netflix|subscription|ott|spotify|prime|hotstar|youtube/, "tv"],
  [/maid|help|cook|driver|parent|mom|dad|family/, "people"],
  [/medic|doctor|health|pharma|hospital/, "health"],
  [/\bsip\b|\brd\b|saving|invest|fund/, "piggy"],
];

const BY_KIND: Record<LineKind, IconKey> = {
  expense: "receipt",
  emi: "bank",
  save: "piggy",
  personal: "wallet",
  family: "people",
};

/** A chart colour per type, so expenses, EMIs and savings tell apart. */
const SLOT: Record<LineKind | "salary" | "invest", number> = {
  salary: 3,
  expense: 7,
  emi: 2,
  save: 1,
  invest: 1,
  personal: 5,
  family: 4,
};

/** The icon for a line: by its name, else by its type. */
export function lineIconKey(
  name: string,
  kind: LineKind | "salary" | "invest",
): IconKey {
  if (kind === "salary") return "banknote";
  if (kind === "invest") return "trend";
  if (kind === "personal" && name === "Personal") return "wallet";
  const n = name.toLowerCase();
  return BY_NAME.find(([re]) => re.test(n))?.[1] ?? BY_KIND[kind];
}

/** The tinted square in front of a Budget line. */
export function LineIcon({
  name,
  kind,
  className,
}: {
  name: string;
  /** "salary" and "invest" are the Salary and Save and invest rows. */
  kind: LineKind | "salary" | "invest";
  className?: string;
}) {
  const Icon = ICONS[lineIconKey(name, kind)];
  const colour = `var(--series-${SLOT[kind]})`;
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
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
