"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createAlertKey, deleteAlertKey } from "@/lib/card-alert-key-actions";
import { gmailScript } from "@/lib/gmail-script";
import { formatDate } from "@/lib/format";

/** Settings: turn on card spends from alert emails and copy the Gmail script. */
export function CardEmailSettings({
  on,
  lastUsed,
  syncUrl,
  missingLast4,
}: {
  on: boolean;
  /** yyyy-mm-dd in IST, or null when the script hasn't run yet. */
  lastUsed: string | null;
  syncUrl: string;
  /** Cards that can't be matched yet. */
  missingLast4: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [script, setScript] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const turnOn = () =>
    start(async () => {
      setError("");
      const res = await createAlertKey();
      if (!res.ok || !res.key) {
        setError(res.ok ? "Couldn't turn it on." : res.error);
        return;
      }
      setScript(gmailScript(syncUrl, res.key));
      router.refresh();
    });
  const turnOff = () =>
    start(async () => {
      setError("");
      const res = await deleteAlertKey();
      if (!res.ok) setError(res.error);
      setScript(null);
      router.refresh();
    });

  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        A script in your Google account sends card alert emails here every hour.
        Each spend after you last typed a card&apos;s outstanding is added to
        it. Typing the outstanding again starts the count fresh.
      </p>
      {missingLast4.length > 0 && (
        <p className="text-warning">
          Add the last 4 digits in Edit card for: {missingLast4.join(", ")}.
        </p>
      )}
      {on && !script && (
        <p>
          On.{" "}
          {lastUsed
            ? `Last check ${formatDate(lastUsed)}.`
            : "The script hasn't checked in yet."}
        </p>
      )}
      {script && (
        <div className="space-y-2">
          <ol className="list-decimal space-y-1 pl-5">
            <li>Open script.google.com and start a new project.</li>
            <li>Replace everything there with the script below.</li>
            <li>
              Pick <strong>setUp</strong> at the top, press Run, and allow
              access when Google asks.
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            The script holds a private key. It&apos;s shown only now, so copy it
            before you leave.
          </p>
          <textarea
            readOnly
            aria-label="Gmail script"
            value={script}
            className="h-40 w-full rounded-xl border bg-muted p-2 font-mono text-xs"
          />
          <Button
            type="button"
            className="min-h-11 w-full"
            onClick={() => {
              void navigator.clipboard
                .writeText(script)
                .then(() => setCopied(true));
            }}
          >
            {copied ? "Copied" : "Copy script"}
          </Button>
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button
          type="button"
          variant={on ? "outline" : "default"}
          className="min-h-11 flex-1"
          disabled={pending}
          onClick={turnOn}
        >
          {on ? "New script" : "Turn on"}
        </Button>
        {on && (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={turnOff}
          >
            Turn off
          </Button>
        )}
      </div>
    </div>
  );
}
