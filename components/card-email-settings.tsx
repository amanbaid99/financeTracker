"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SyncNowButton } from "@/components/sync-now-button";
import {
  createAlertKey,
  deleteAlertKey,
  saveScriptUrl,
} from "@/lib/card-alert-key-actions";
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

/** The script's web app link, so Sync now can ask it to check Gmail. */
function ScriptLink({ saved }: { saved: string | null }) {
  const router = useRouter();
  const [url, setUrl] = useState(saved ?? "");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const save = () =>
    start(async () => {
      setMsg(null);
      const res = await saveScriptUrl(url);
      if (!res.ok) {
        setMsg({ text: res.error, bad: true });
        return;
      }
      setMsg({
        text: url.trim() ? "Saved. Sync now is on." : "Removed.",
        bad: false,
      });
      router.refresh();
    });
  return (
    <div className="space-y-2 border-t pt-3">
      <p className="font-medium">Sync now</p>
      <p className="text-muted-foreground">
        To check Gmail from the app, publish the script once: in the script,
        press Deploy, New deployment, pick Web app, set Execute as to Me and Who
        has access to Anyone, then Deploy. Copy the Web app URL here. Only
        Tracker can use it: the script checks a code only Tracker has.
      </p>
      <label htmlFor="script-url" className="sr-only">
        Web app URL
      </label>
      <Input
        id="script-url"
        inputMode="url"
        autoComplete="off"
        placeholder="https://script.google.com/macros/s/.../exec"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className="min-h-11"
      />
      {msg && (
        <p
          className={
            msg.bad ? "text-xs text-danger" : "text-xs text-muted-foreground"
          }
        >
          {msg.text}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-1">
        <Button
          type="button"
          variant="outline"
          className="mr-auto min-h-11"
          disabled={pending || url.trim() === (saved ?? "")}
          onClick={save}
        >
          Save link
        </Button>
        {saved && <SyncNowButton />}
      </div>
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
      <p className="text-muted-foreground">
        It also sends CAS statements from CAMS, KFintech, NSDL and CDSL. They
        show on Status as a fund update for you to review.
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
              access when Google asks. It checks now and then every 4 hours.
            </li>
            <li>
              For Sync now: press Deploy, New deployment, pick Web app, set Who
              has access to Anyone, and copy the link into Sync now below. If
              you published it before, use Manage deployments, edit, and pick
              New version instead, so the link stays the same.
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
      {on && <ScriptLink saved={health?.scriptUrl ?? null} />}
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button
          type="button"
          variant={on ? "outline" : "default"}
          className="min-h-11 flex-1 lg:flex-none"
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
