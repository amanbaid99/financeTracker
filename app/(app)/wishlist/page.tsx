import type { Metadata } from "next";
import { Wishlist } from "@/components/wishlist";
import { todayIST } from "@/lib/dates";
import { loadMind, loadPersonal } from "@/lib/mind-data";

export const metadata: Metadata = { title: "Wishlist" };

/**
 * Things you want (owner, 20 Dec 2026), reworked to figures on top and wants
 * grouped by how long they've waited (owner, 22 Dec 2026). No AI.
 */
export default async function WishlistPage() {
  const [items, personal] = await Promise.all([loadMind(), loadPersonal()]);
  return <Wishlist items={items} personal={personal} today={todayIST()} />;
}
