import type { NextConfig } from "next";

// Every page in this app is per-user and private, so pages render per request.
// Cache Components stays off to keep data loading simple.
const nextConfig: NextConfig = {
  // When this version was built, and what it changed, for "App updated" in
  // Settings. Vercel gives the commit message; locally it's left empty.
  env: {
    NEXT_PUBLIC_BUILT_AT: new Date().toISOString(),
    NEXT_PUBLIC_BUILD_NOTE: (process.env.VERCEL_GIT_COMMIT_MESSAGE ?? "")
      .split("\n")[0]
      .slice(0, 120),
  },
  // On Vercel, /api/cas_parse is the Python function in api/. Locally (and in
  // e2e tests) it's served by scripts/cas_dev_server.py when this is set.
  // Pages from earlier versions. A Home Screen app can still open these
  // (iPhone remembers its installed start URL), so keep aliases working.
  async redirects() {
    const old = [
      "/dashboard",
      "/budget",
      "/holdings",
      "/details",
      "/month",
      "/update",
      // 28 Dec 2026: the balance page joined Edit loan.
      "/updates",
      "/onboarding",
    ];
    return [
      { source: "/radar/:path*", destination: "/goals", permanent: false },
      // 14 Dec 2026: Net worth joined Goals, and Plan a withdrawal was removed.
      { source: "/assets", destination: "/net-worth", permanent: false },
      { source: "/assets/withdraw", destination: "/goals", permanent: false },
      {
        source: "/assets/net-worth/:path*",
        destination: "/net-worth",
        permanent: false,
      },
      // 16 Nov 2026: Portfolio became Assets and Roadmap joined Your plan.
      // 17 Nov 2026: Liabilities was removed; loans live in goals, cards
      // are back at /cards and Covered till salary is under Goals.
      { source: "/portfolio", destination: "/net-worth", permanent: false },
      {
        source: "/portfolio/:rest*",
        destination: "/assets/:rest*",
        permanent: false,
      },
      {
        source: "/liabilities/cards",
        destination: "/cards",
        permanent: false,
      },
      // 28 Dec 2026: Household became the Mom loan; Wishlist was removed
      // (owner: simpler). Spending came back on 30 Dec 2026.
      // Spending was removed (owner, 2 Jan 2027).
      ...["/cards/household", "/wishlist", "/ask", "/cards/spends"].map(
        (source) => ({
          source,
          destination: "/cards",
          permanent: false,
        }),
      ),
      // 1 Dec 2026: Covered till salary, Help and What's new were removed.
      ...["/liabilities/salary", "/goals/runway", "/goals/salary"].map(
        (source) => ({
          source,
          destination: "/goals/budget",
          permanent: false,
        }),
      ),
      ...["/help", "/whats-new"].map((source) => ({
        source,
        destination: "/cards",
        permanent: false,
      })),
      // 3 Dec 2026: Home is off; Cards is the first page.
      { source: "/today", destination: "/cards", permanent: false },
      // Milestones live on each card's own page now.
      { source: "/cards/milestones", destination: "/cards", permanent: false },
      // Lounge visits were removed (12 Dec 2026).
      {
        source: "/cards/:id/lounges",
        destination: "/cards/:id",
        permanent: false,
      },
      { source: "/liabilities", destination: "/net-worth", permanent: false },
      ...["/goals/plan", "/goals/order", "/goals/roadmap"].map((source) => ({
        source,
        destination: "/goals",
        permanent: false,
      })),
      // Old SIP and records pages live in Budget (stubs removed 28 Dec 2026).
      ...["/goals/sip", "/goals/budget/records"].map((source) => ({
        source,
        destination: "/goals/budget",
        permanent: false,
      })),
      // An old goal link opens that goal on the list.
      {
        source: "/goals/:id([0-9a-fA-F-]{36})",
        destination: "/goals?open=:id",
        permanent: false,
      },
      // Home returned on 18 Nov 2026 at /today.
      ...[...old, "/home", "/overview"].flatMap((p) => [
        {
          source: p,
          destination: ["/home", "/overview", "/dashboard"].includes(p)
            ? "/cards"
            : "/goals",
          permanent: false,
        },
        {
          source: `${p}/:rest*`,
          destination: ["/home", "/overview", "/dashboard"].includes(p)
            ? "/cards"
            : "/goals",
          permanent: false,
        },
      ]),
    ];
  },
  async headers() {
    return [
      {
        // Always check for a new service worker, so updates reach the app.
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
        ],
      },
    ];
  },
  async rewrites() {
    const dev = process.env.CAS_PARSER_DEV_URL;
    return dev
      ? [
          "/api/cas_parse",
          "/api/cas_email",
          "/api/pdf_text",
          "/api/card_pdf",
        ].map((p) => ({
          source: p,
          destination: `${dev}${p}`,
        }))
      : [];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
