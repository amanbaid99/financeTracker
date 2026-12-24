"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  deletePushSubscription,
  savePushSubscription,
  sendTestPush,
} from "@/lib/push-actions";

type State =
  | "checking"
  | "not-set-up"
  | "home-screen"
  | "unsupported"
  | "blocked"
  | "off"
  | "on";

function keyBytes(base64url: string) {
  const b64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function registration() {
  if (!("serviceWorker" in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration("/")) ?? null;
}

/**
 * Settings: a phone notification when a card spend or bank payment arrives
 * from email. Per phone: each one turns it on for itself. On an iPhone it
 * only works in the app added to the Home Screen.
 */
export function PushSettings({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("checking");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);

  useEffect(() => {
    (async () => {
      if (!publicKey) return setState("not-set-up");
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as { standalone?: boolean }).standalone === true;
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
      if (!("PushManager" in window) || !("Notification" in window))
        return setState(apple && !standalone ? "home-screen" : "unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await registration();
      if (!reg)
        return setState(apple && !standalone ? "home-screen" : "unsupported");
      const sub = await reg.pushManager.getSubscription();
      setState(sub && Notification.permission === "granted" ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, [publicKey]);

  const turnOn = () =>
    start(async () => {
      setMsg(null);
      try {
        // Must be asked straight from the tap, or iOS refuses.
        const allowed = await Notification.requestPermission();
        if (allowed !== "granted") {
          setState(allowed === "denied" ? "blocked" : "off");
          return;
        }
        const reg = await registration();
        if (!reg || !publicKey) throw new Error();
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes(publicKey),
          }));
        const res = await savePushSubscription(sub.toJSON());
        if (!res.ok) {
          setMsg({ text: res.error, bad: true });
          return;
        }
        setState("on");
        setMsg({ text: "On for this phone.", bad: false });
      } catch {
        setMsg({ text: "Couldn't turn them on. Try again.", bad: true });
      }
    });

  const turnOff = () =>
    start(async () => {
      setMsg(null);
      try {
        const sub = await (await registration())?.pushManager.getSubscription();
        if (sub) {
          await deletePushSubscription(sub.endpoint);
          await sub.unsubscribe();
        }
        setState("off");
        setMsg({ text: "Off for this phone.", bad: false });
      } catch {
        setMsg({ text: "Couldn't turn them off. Try again.", bad: true });
      }
    });

  const test = () =>
    start(async () => {
      setMsg(null);
      const res = await sendTestPush();
      setMsg(
        res.ok
          ? { text: "Sent. It should show in a few seconds.", bad: false }
          : { text: res.error, bad: true },
      );
    });

  const note: Record<State, string> = {
    checking: "Checking this phone…",
    "not-set-up": "Not set up yet: the app needs its notification keys first.",
    "home-screen":
      "Open Tracker from your Home Screen to turn these on. Safari tabs can't show them.",
    unsupported:
      "This browser can't show notifications. Try the installed app.",
    blocked:
      "Notifications are blocked for Tracker. Allow them in your phone's Settings, then come back.",
    off: "Get a notification when a card spend or bank payment comes in from your emails.",
    on: "On for this phone. You'll get one for each new card spend or bank payment.",
  };

  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">{note[state]}</p>
      {msg && (
        <p
          className={
            msg.bad ? "text-xs text-danger" : "text-xs text-muted-foreground"
          }
        >
          {msg.text}
        </p>
      )}
      {state === "off" && (
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={turnOn}
        >
          Turn on
        </Button>
      )}
      {state === "on" && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={test}
          >
            Send a test
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={turnOff}
          >
            Turn off
          </Button>
        </div>
      )}
    </div>
  );
}
