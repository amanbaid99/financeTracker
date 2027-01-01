import type { Metadata } from "next";
import { SplitterView } from "@/components/splitter-view";
import { loadSplitter } from "@/lib/splitter-data";

export const metadata: Metadata = { title: "Splitter" };

/** The Splitter for a Splitter-only login: the one shared ledger. */
export default async function SharedPage() {
  return <SplitterView data={await loadSplitter()} />;
}
