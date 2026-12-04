"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createAlertKey, deleteAlertKey } from "@/lib/card-alert-key-actions";
import { gmailScript } from "@/lib/gmail-script";
import { unmatchedText, type SyncHealth } from "@/lib/card-sync-health";

/** How the script is doing: last check, what it saved, what needs fixing. */
function SyncStatus({ health }: { health: SyncHealth }) {
  return (
    <div aria-label="Sync status" className="space-y-1 rounded-xl bg-muted p-3">
      <p className={health.stale ? "font-medium text-danger" : "font-medium"}>
        {health.lastCheck
          ? `Last check ${health.lastCheck}`
          : "On. The script hasn't checked in yet."}
      </p>
      {health.lastCheck && (
        <p className="text-muted-foreground">
          {health.added === 0
            ? "No new spends on that check."
            : `${health.added} new spend${health.added === 1 ? "" : "s"} saved on that check.`}
        </p>
      )}
      {health.lastSpend && (
        <p className="text-muted-foreground">
          Latest spend: {health.lastSpend.card}, {health.lastSpend.when}.
        </p>
      )}
      {health.stale && (
        <p className="text-danger">
          {health.lastCheck
            ? "That's over 12 hours ago. Open the script in Google and check its trigger is still there."
            : "Run setUp in the script once so it starts checking."}
        </p>
      )}
      {health.unmatched.length > 0 && (
        <p className="text-warning">{unmatchedText(health.unmatched)}</p>
      )}
    </div>
  );
}

/** Settings: turn on card spends from alert emails and copy the Gmail script. */
export function CardEmailSettings({
  health,
  syncUrl,
  missingLast4,
}: {
  /** Null when it's off. */
  health: SyncHealth | null;
  syncUrl: string;
  /** Cards that can't be matched yet. */
  missingLast4: string[];
}) {
  const router = useRouter();
  const on = health !== null;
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
        A script in your Google account sends card alert emails here every few
        hours. Each spend after you last typed a card&apos;s outstanding is
        added to it. Typing the outstanding again starts the count fresh.
      </p>
      {missingLast4.length > 0 && (
        <p className="text-warning">
          Add the last 4 digits in Edit card for: {missingLast4.join(", ")}.
        </p>
      )}
      {health && !script && <SyncStatus health={health} />}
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
