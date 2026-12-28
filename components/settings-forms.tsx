"use client";

import { useState, useTransition } from "react";
import { Field } from "@/components/forms/field";
import { applyTheme, ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  deleteAccount,
  saveHiddenTabs,
  saveTheme,
  signOut,
} from "@/lib/actions";
import type { Accent, Theme } from "@/lib/theme";

function useAction() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (
    fn: () => Promise<{ ok: boolean; error?: string }>,
    okText = "Saved",
  ) =>
    start(async () => {
      setMsg(null);
      const res = await fn();
      setMsg(
        res.ok
          ? { ok: true, text: okText }
          : { ok: false, text: res.error ?? "Failed" },
      );
    });
  const status = msg && (
    <span
      role="status"
      className={`text-xs ${msg.ok ? "text-success" : "text-danger"}`}
    >
      {msg.text}
    </span>
  );
  return { pending, run, status };
}

export function ThemeSettings({
  theme: t0,
  accent: a0,
}: {
  theme: Theme;
  accent: Accent;
}) {
  const [theme, setTheme] = useState(t0);
  const [accent, setAccent] = useState(a0);
  const { pending, run, status } = useAction();
  return (
    <div className="space-y-4">
      <ThemePicker
        theme={theme}
        accent={accent}
        onChange={(t, a) => {
          setTheme(t);
          setAccent(a);
          applyTheme(t, a);
          // Saved as soon as you tap: a look is easy to change back.
          run(() => saveTheme({ theme: t, accent: a }));
        }}
      />
      <p className="min-h-4 text-xs text-muted-foreground" aria-live="polite">
        {pending ? "Saving…" : (status ?? "Changes save as you tap.")}
      </p>
    </div>
  );
}

const TAB_CHOICES = [
  { id: "goals", label: "Goals" },
  { id: "net-worth", label: "Net worth" },
] as const;

/**
 * Show or hide the Goals and Net worth tabs (owner, 28 Dec 2026). Status
 * and Budget always show. Hidden pages still open from a link.
 */
export function TabSettings({ hidden: h0 }: { hidden: string[] }) {
  const [hidden, setHidden] = useState(h0);
  const { pending, run, status } = useAction();
  return (
    <div className="space-y-2">
      <ul className="divide-y">
        {TAB_CHOICES.map((t) => {
          const shown = !hidden.includes(t.id);
          return (
            <li key={t.id}>
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
                Show {t.label}
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  checked={shown}
                  disabled={pending}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? hidden.filter((x) => x !== t.id)
                      : [...hidden, t.id];
                    setHidden(next);
                    run(() => saveHiddenTabs({ hidden: next }));
                  }}
                />
              </label>
            </li>
          );
        })}
      </ul>
      <p className="min-h-4 text-xs text-muted-foreground" aria-live="polite">
        {pending
          ? "Saving…"
          : (status ??
            "Status and Budget always show. Changes save as you tap.")}
      </p>
    </div>
  );
}

export function AccountSettings() {
  const [confirm, setConfirm] = useState("");
  const { pending, run, status } = useAction();
  return (
    <div className="space-y-5">
      <form action={signOut}>
        <Button type="submit" variant="outline">
          Sign out
        </Button>
      </form>
      <details className="group rounded-lg border border-danger/40 px-3 open:pb-3">
        <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-medium text-danger">
          Delete account
        </summary>
        <div className="mt-2 space-y-2">
          <p className="text-sm text-muted-foreground">
            Permanently deletes your account, goals and investments. This
            can&apos;t be undone.
          </p>
          <Field label="Type DELETE to confirm" htmlFor="del">
            <Input
              id="del"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
            />
          </Field>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="destructive"
              disabled={pending || confirm !== "DELETE"}
              onClick={() => run(() => deleteAccount(confirm))}
            >
              Delete everything
            </Button>
            {status}
          </div>
        </div>
      </details>
    </div>
  );
}
