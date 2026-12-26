import type { Metadata } from "next";
import { Wishlist } from "@/components/wishlist";
import { loadMind } from "@/lib/mind-data";
import { planWishlist } from "@/lib/wish-plan";
import { loadWishPlan } from "@/lib/wish-plan-data";

export const metadata: Metadata = { title: "Wishlist" };

/**
 * Wishlist as a buying plan (owner, 26 Dec 2026): Personal left till
 * salary, the Wishlist pot, your order of things and every want in the
 * month it fits. Fixed rules in lib/wish-plan.ts, no AI.
 */
export default async function WishlistPage() {
  const items = await loadMind();
  const data = await loadWishPlan(items);
  const plan = planWishlist({ items, ...data });
  return (
    <Wishlist
      items={items}
      plan={plan}
      pot={data.pot}
      personal={data.personal}
      today={data.today}
    />
  );
}
