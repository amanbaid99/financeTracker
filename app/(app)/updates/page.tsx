import { BackLink } from "@/components/back-link";
import { loadLoans } from "@/lib/data";
import { LoanBalanceUpdate } from "@/components/loan-balance-update";

export const metadata = { title: "Update loan balance" };
export default async function UpdatesPage({
  searchParams,
}: {
  searchParams: Promise<{ loan?: string }>;
}) {
  const { loan: id } = await searchParams;
  const loans = await loadLoans();
  const loan = loans.find((l) => l.id === id);
  return (
    <main className="space-y-4">
      <BackLink fallback="/goals" label="Goals" />
      <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
        Update loan balance
      </h1>
      {loan ? (
        <LoanBalanceUpdate loan={loan} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Pick a loan under What you owe on Goals, then Update loan balance.
        </p>
      )}
    </main>
  );
}
