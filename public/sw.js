// Tracker's service worker. Small on purpose:
// - App files (/_next/static, icons) are cached so the installed app opens fast.
// - Pages always come from the network, so numbers are never stale. Only
//   when there's no connection does a page fall back to /offline.html.
// - Nothing personal is cached: no pages, no API or Supabase responses.
// - Phone notifications for card spends and bank payments (lib/push.ts).
const VERSION = "v2";
const STATIC = `tracker-static-${VERSION}`;
const PRECACHE = ["/offline.html", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== STATIC).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }

  // Built files have content hashes in their names, so they never change.
  if (
    url.pathname.startsWith("/_next/static/") ||
    PRECACHE.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// A card spend or bank payment from email (lib/alert-push.ts makes the text).
self.addEventListener("push", (event) => {
  let m = {};
  try {
    m = event.data ? event.data.json() : {};
  } catch {
    m = {};
  }
  event.waitUntil(
    self.registration.showNotification(m.title || "Tracker", {
      body: m.body || "",
      tag: m.tag,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: {
        url:
          typeof m.url === "string" && m.url.startsWith("/") ? m.url : "/cards",
      },
    }),
  );
});

// Tapping one opens its page, in the app if it's already open.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url || "/cards",
    self.location.origin,
  ).href;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        for (const c of list) {
          if (c.url.startsWith(self.location.origin) && "focus" in c) {
            return c
              .focus()
              .then((w) => (w && "navigate" in w ? w.navigate(url) : w));
          }
        }
        return self.clients.openWindow(url);
      }),
  );
});
