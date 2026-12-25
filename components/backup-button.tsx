"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * Downloads the backup without leaving the page. In the installed app on an
 * iPhone a plain file link opens a preview with no way back, so the file is
 * fetched here and handed to the share sheet (Save to Files). Elsewhere it
 * downloads as a normal file.
 */
export function BackupButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/settings/backup", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const name =
        /filename="([^"]+)"/.exec(
          res.headers.get("content-disposition") ?? "",
        )?.[1] ?? "tracker-backup.zip";
      const blob = await res.blob();
      const file = new File([blob], name, { type: "application/zip" });
      const phone = window.matchMedia("(pointer: coarse)").matches;
      if (phone && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
        } catch (e) {
          // Closing the share sheet isn't an error.
          if ((e as Error).name !== "AbortError") throw e;
        }
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      // Shows the new "Last backup" date.
      router.refresh();
    } catch {
      setError("Could not make the backup. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full lg:w-auto"
        disabled={busy}
        onClick={download}
      >
        {busy ? "Making backup…" : "Download backup"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
