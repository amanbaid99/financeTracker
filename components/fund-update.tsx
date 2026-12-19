import Link from "next/link";
import { formatDate } from "@/lib/format";

const SOURCE: Record<string, string> = {
  CAMS: "CAMS",
  KFINTECH: "KFintech",
  NSDL: "NSDL",
  CDSL: "CDSL",
};

/** A small line on Status when a CAS from email is waiting for review. */
export function FundUpdate({
  statement,
}: {
  statement: {
    id: string;
    source: string;
    statementDate: string | null;
    funds: number;
  } | null;
}) {
  if (!statement) return null;
  const from = SOURCE[statement.source] ?? statement.source;
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-3 text-sm">
      <p>
        Fund update from {from}
        {statement.statementDate
          ? ` (${formatDate(statement.statementDate)})`
          : ""}
        .{" "}
        <span className="text-muted-foreground">
          {statement.funds} holding{statement.funds === 1 ? "" : "s"}
        </span>
      </p>
      <Link
        href={`/import?statement=${statement.id}`}
        className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
      >
        Review
      </Link>
    </div>
  );
}
