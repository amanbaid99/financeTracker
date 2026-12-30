// Which card to use next. Plain arithmetic on milestones, deadlines and the
// person's usual monthly card spend. No AI, nothing saved.

import { type MilestoneState } from "@/lib/cards";

export const SPEND_CATEGORIES = {
  travel: "Travel",
  dining: "Dining",
  groceries: "Groceries",
  fuel: "Fuel",
  online: "Shopping",
  bills: "Bills and utilities",
  upi: "UPI",
  international: "International",
  insurance: "Insurance",
  gift_cards: "Gift cards",
  rent: "Rent",
  gold: "Gold",
  wallet: "Wallet loading",
  emi: "EMI payments",
} as const;
export type SpendCategory = keyof typeof SPEND_CATEGORIES;
export const SPEND_CATEGORY_KEYS = Object.keys(
  SPEND_CATEGORIES,
) as SpendCategory[];

export type PlanStatus = "chase" | "stretch" | "unlikely";

export interface PlannedMilestone {
  cardId: string;
  cardLabel: string;
  milestone: MilestoneState;
  status: PlanStatus;
  /** Extra spend a month this milestone needs on top of earlier ones on the same card. */
  perMonth: number;
}

export interface CardAdvice {
  /** Usual total card spend a month, from logged bills; null with none. */
  capacity: number | null;
  plan: PlannedMilestone[];
  /** Spend a month left after the milestones being chased. */
  spare: number | null;
  pick: { cardId: string; cardLabel: string; reason: string } | null;
  /** Cards suited to the chosen category, best first. */
  forCategory: { cardId: string; cardLabel: string }[];
}
