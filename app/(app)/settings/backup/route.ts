import { BACKUP_TABLES, backupFileName, toCsv, zipFiles } from "@/lib/backup";
import { requireUser } from "@/lib/data";
import { todayIST } from "@/lib/dates";

// The monthly backup: the owner taps Download backup in Settings and gets
// every table of their data as CSV files in one .zip. Read with the owner's
// own session, so row level security limits it to their rows.

export async function GET() {
  const { supabase, user } = await requireUser();
  const today = todayIST();
  const results = await Promise.all(
    BACKUP_TABLES.map(async (table) => {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .eq("user_id", user.id);
      if (error) throw new Error(`${table}: ${error.message}`);
      return {
        name: backupFileName(table),
        text: toCsv((data ?? []) as Record<string, unknown>[]),
      };
    }),
  ).catch(() => null);
  if (!results)
    return new Response("Could not make the backup. Try again.", {
      status: 500,
    });
  // Remember the day for the monthly nudge (fine to miss before the migration).
  await supabase
    .from("settings")
    .update({ backup_on: today })
    .eq("user_id", user.id);
  return new Response(zipFiles(results, today), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="tracker-backup-${today}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
