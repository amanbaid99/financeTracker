import type { Metadata } from "next";
import { SplitterView } from "@/components/splitter-view";
import { loadSplitter } from "@/lib/splitter-data";

export const metadata: Metadata = { title: "Splitter" };

/** The Splitter, for the owner: every person's ledger (owner, 1 Jan 2027). */
export default async function SplitPage() {
  return <SplitterView data={await loadSplitter()} />;
}
