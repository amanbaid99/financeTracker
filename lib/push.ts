import "server-only";
import { sendNotification, type PushSubscription } from "web-push";
import type { PushMessage } from "@/lib/alert-push";

// Web Push to the owner's installed app. Messages are encrypted for the phone,
// so the push service (Apple, Google) can't read them. Off until the keys are
// set: NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (docs/SETUP.md).

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export function pushReady(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY,
  );
}

function vapid() {
  // Apple refuses a localhost subject, so fall back to a contact address.
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
  const subject = site.startsWith("https://")
    ? site
    : contact
      ? `mailto:${contact}`
      : "https://tracker.invalid";
  return {
    subject,
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    privateKey: process.env.VAPID_PRIVATE_KEY!,
  };
}

/**
 * Sends every message to every phone. Returns the phones the push service
 * says are gone (they should be forgotten) and how many sends worked.
 * Never throws: a failed notification mustn't fail the sync.
 */
export async function sendPush(
  targets: PushTarget[],
  messages: PushMessage[],
): Promise<{ sent: number; gone: string[] }> {
  if (!pushReady() || targets.length === 0 || messages.length === 0)
    return { sent: 0, gone: [] };
  const details = vapid();
  const gone = new Set<string>();
  let sent = 0;
  await Promise.all(
    targets.flatMap((t) =>
      messages.map(async (m) => {
        const sub: PushSubscription = {
          endpoint: t.endpoint,
          keys: { p256dh: t.p256dh, auth: t.auth },
        };
        try {
          await sendNotification(sub, JSON.stringify(m), {
            vapidDetails: details,
            TTL: 60 * 60 * 24,
            urgency: "normal",
            timeout: 5000,
          });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) gone.add(t.endpoint);
        }
      }),
    ),
  );
  return { sent, gone: [...gone] };
}
