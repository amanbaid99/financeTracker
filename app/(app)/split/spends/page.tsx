import type { Metadata } from "next";
import { SpendPicker } from "@/components/spend-picker";
import { loadSpendPicker } from "@/lib/splitter-data";

export const metadata: Metadata = { title: "Add from your spends" };

/**
 * Your latest 50 spends, 10 a page: tick one or many and add them to a
 * Splitter ledger (owner, 2 Jan 2027).
 */
export default async function SplitSpendsPage({
  searchParams,
}: {
  searchParams: Promise<{ to?: string }>;
}) {
  const [{ to }, data] = await Promise.all([searchParams, loadSpendPicker()]);
  return <SpendPicker {...data} to={to ?? null} />;
}
