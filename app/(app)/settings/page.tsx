import { BackLink } from "@/components/back-link";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AccountSettings,
  AskSettings,
  ThemeSettings,
} from "@/components/settings-forms";
import { InviteSettings } from "@/components/invite-settings";
import { BackupButton } from "@/components/backup-button";
import { CardEmailSettings } from "@/components/card-email-settings";
import { PushSettings } from "@/components/push-settings";
import { headers } from "next/headers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  loadBackupOn,
  loadSnapshot,
  loadSyncHealth,
  requireUser,
} from "@/lib/data";
import { formatDate } from "@/lib/format";
import { asAccent, asTheme } from "@/lib/theme";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [{ supabase, user }, snap] = await Promise.all([
    requireUser(),
    loadSnapshot(),
  ]);
  const theme = snap.profile?.theme ?? "auto";
  const accent = snap.profile?.accent ?? "ink";
  const profile = snap.profile;
  const isAdmin = snap.is_admin;
  const [health, cardRows, h, backupOn] = await Promise.all([
    loadSyncHealth(),
    supabase
      .from("credit_cards")
      .select("label,last4")
      .eq("user_id", user.id)
      .order("created_at"),
    headers(),
    loadBackupOn(),
  ]);
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  const invites = isAdmin
    ? ((await supabase.rpc("list_invites")).data ?? [])
    : [];
  return (
    <main className="page-wide space-y-5">
      <BackLink fallback="/goals" label="Goals" />
      <div className="space-y-1">
        <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {user.email}
        </p>
      </div>
      {/* Two columns of cards on a laptop or desktop. */}
      <div className="space-y-5 lg:columns-2 lg:gap-5 lg:space-y-0 lg:[&>*]:mb-5 lg:[&>*]:break-inside-avoid">
        <Card>
          <CardHeader>
            <CardTitle>Look</CardTitle>
          </CardHeader>
          <CardContent>
            <ThemeSettings theme={asTheme(theme)} accent={asAccent(accent)} />
          </CardContent>
        </Card>
        {isAdmin && (
          <Card>
            <CardHeader>
              <CardTitle>Invite people</CardTitle>
            </CardHeader>
            <CardContent>
              <InviteSettings
                me={(user.email ?? "").toLowerCase()}
                invites={invites.map((i) => ({
                  email: i.email,
                  note: i.note,
                  joined: i.joined,
                }))}
              />
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Card spends from email</CardTitle>
          </CardHeader>
          <CardContent>
            <CardEmailSettings
              health={health}
              syncUrl={`${proto}://${host}/sync/card-alerts`}
              missingLast4={(cardRows.error ? [] : cardRows.data)
                .filter((c) => !c.last4)
                .map((c) => c.label)}
            />
          </CardContent>
        </Card>
        <Card id="notifications">
          <CardHeader>
            <CardTitle>Phone notifications</CardTitle>
          </CardHeader>
          <CardContent>
            <PushSettings
              publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null}
            />
          </CardContent>
        </Card>
        <Card id="backup">
          <CardHeader>
            <CardTitle>Backup</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Everything you&apos;ve saved, as CSV files in one .zip. Keep a
              copy once a month.{" "}
              {backupOn
                ? `Last backup ${formatDate(backupOn)}.`
                : "No backup yet."}
            </p>
            <BackupButton />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ask</CardTitle>
          </CardHeader>
          <CardContent>
            <AskSettings enabled={profile?.ai_enabled ?? false} />
            <p className="mt-3 text-sm">
              <Link
                href="/ask"
                className="inline-flex min-h-11 items-center text-primary underline"
              >
                Open Ask
              </Link>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent>
            <AccountSettings />
            <p className="mt-4 text-sm">
              <Link
                href="/privacy"
                className="inline-flex min-h-11 items-center text-primary underline"
              >
                Privacy policy
              </Link>
            </p>
            <AppUpdated />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

/** When the app was last updated, so the owner can tell a fix is live. */
function AppUpdated() {
  const at = process.env.NEXT_PUBLIC_BUILT_AT;
  if (!at) return null;
  const when = new Date(at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const note = process.env.NEXT_PUBLIC_BUILD_NOTE;
  return (
    <p className="mt-2 text-sm text-muted-foreground">
      App updated {when}
      {note ? `: ${note}` : ""}
    </p>
  );
}
