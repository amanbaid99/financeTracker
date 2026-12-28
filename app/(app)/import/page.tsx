import { BackLink } from "@/components/back-link";
import type { Metadata } from "next";
import { ImportFlow } from "@/components/import-flow";
import { createClient } from "@/lib/supabase/server";
import {
  parsedStatementSchema,
  type ParsedStatement,
} from "@/lib/statement/review";

export const metadata: Metadata = { title: "Import statement" };

/** A CAS the Gmail script already read, waiting for review. */
async function emailed(
  id: string | undefined,
): Promise<{ id: string; statement: ParsedStatement } | null> {
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("pending_statements")
    .select("id, statement")
    .eq("id", id)
    .eq("status", "new")
    .maybeSingle();
  const parsed = parsedStatementSchema.safeParse(data?.statement);
  return data && parsed.success
    ? { id: data.id, statement: parsed.data }
    : null;
}

export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<{ statement?: string }>;
}) {
  const { statement } = await searchParams;
  const fromEmail = await emailed(statement);
  const back = fromEmail
    ? { href: "/cards", label: "Status" }
    : { href: "/net-worth", label: "Net worth" };
  return (
    <main className="space-y-4">
      <BackLink fallback={back.href} label={back.label} />
      <div className="space-y-1">
        <div className="flex items-center gap-1">
          <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
            {fromEmail ? "Review fund update" : "Import a statement"}
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {fromEmail
            ? "This statement came by email. Check the changes, then save. Nothing changes until you do."
            : "Upload your CAS and we'll update every fund's value in one go. You check everything before it's saved."}
        </p>
      </div>
      <ImportFlow back={back} fromEmail={fromEmail} />
    </main>
  );
}
