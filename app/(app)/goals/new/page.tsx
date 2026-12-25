import { BackLink } from "@/components/back-link";
import type { Metadata } from "next";
import { NewGoal } from "@/components/new-goal";
import { todayIST } from "@/lib/dates";

export const metadata: Metadata = { title: "New goal" };

/** `?name=&target=&from=` fill the form from an On my mind note. */
export default async function NewGoalPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; target?: string; from?: string }>;
}) {
  const { name, target, from } = await searchParams;
  const amount = Number(target);
  const initial = {
    ...(name?.trim() ? { name: name.trim().slice(0, 60) } : {}),
    ...(Number.isInteger(amount) && amount > 0 ? { target: amount } : {}),
  };
  return (
    <main className="space-y-4">
      <BackLink fallback="/goals" label="Your goals" />
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">New goal</h1>
      <NewGoal
        today={todayIST()}
        initial={Object.keys(initial).length ? initial : undefined}
        fromMind={from && /^[0-9a-f-]{36}$/i.test(from) ? from : undefined}
      />
    </main>
  );
}
