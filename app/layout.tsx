import type { Metadata, Viewport } from "next";
import {
  Geist_Mono,
  Instrument_Serif,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { cookies } from "next/headers";
import { ServiceWorker } from "@/components/service-worker";
import {
  ACCENT_COOKIE,
  asAccent,
  asTheme,
  AUTO_THEME_SCRIPT,
  THEME_COOKIE,
} from "@/lib/theme";
import splashSizes from "@/lib/splash-sizes.json";
import "./globals.css";

// Ascent type (owner, 25 Dec 2026).
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});
// The line at the top of Status.
const serif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: "italic",
  subsets: ["latin"],
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Tracker", template: "%s · Tracker" },
  description:
    "What should your next rupee go toward? A personal planning tool.",
  robots: { index: false, follow: false },
  applicationName: "Tracker",
  appleWebApp: {
    capable: true,
    title: "Tracker",
    statusBarStyle: "default",
    // iPhone launch screens (logo on a plain background), one per screen
    // size. Made by scripts/make-splash.mjs.
    startupImage: splashSizes.map(([w, h, dpr]) => ({
      url: `/splash/${w * dpr}x${h * dpr}.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
    })),
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e10" },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const store = await cookies();
  const theme = asTheme(store.get(THEME_COOKIE)?.value);
  const accent = asAccent(store.get(ACCENT_COOKIE)?.value);
  return (
    <html
      lang="en-IN"
      data-theme={theme}
      data-accent={accent}
      className={`${jakarta.variable} ${geistMono.variable} ${serif.variable} h-full antialiased`}
      // The Automatic theme swaps data-theme for white or black before
      // React loads.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: AUTO_THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
