/** "auto" follows the phone: White in light mode, Black in dark mode. */
export const THEMES = ["auto", "white", "black", "beige"] as const;
export const ACCENTS = [
  "ink",
  "green",
  "teal",
  "blue",
  "indigo",
  "violet",
  "plum",
  "rose",
  "terracotta",
  "gold",
  "graphite",
] as const;
export type Theme = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];

export const THEME_COOKIE = "tracker_theme";
export const ACCENT_COOKIE = "tracker_accent";

export function asTheme(v: string | undefined | null): Theme {
  return (THEMES as readonly string[]).includes(v ?? "")
    ? (v as Theme)
    : "auto";
}
export function asAccent(v: string | undefined | null): Accent {
  return (ACCENTS as readonly string[]).includes(v ?? "")
    ? (v as Accent)
    : "ink";
}

export const THEME_LABELS: Record<Theme, string> = {
  auto: "Automatic",
  white: "White",
  black: "Black",
  beige: "Beige",
};
export const ACCENT_LABELS: Record<Accent, string> = {
  ink: "Ink",
  green: "Green",
  teal: "Teal",
  blue: "Blue",
  indigo: "Indigo",
  violet: "Violet",
  plum: "Plum",
  rose: "Rose",
  terracotta: "Terracotta",
  gold: "Gold",
  graphite: "Graphite",
};
export const ACCENT_SWATCH: Record<Accent, string> = {
  ink: "#141414",
  green: "#137a3a",
  teal: "#0f766e",
  blue: "#1d4ed8",
  indigo: "#4338ca",
  violet: "#6d28d9",
  plum: "#86198f",
  rose: "#be123c",
  terracotta: "#a8411c",
  gold: "#8a5a00",
  graphite: "#3f3f46",
};
/** CSS backgrounds for the theme picker's circles. */
export const THEME_SWATCH: Record<Theme, string> = {
  auto: "linear-gradient(135deg, #f4f2ee 50%, #0e0e10 50%)",
  white: "#f4f2ee",
  black: "#0e0e10",
  beige: "#f5efe4",
};

/**
 * Runs in <head> before the page paints. "auto" is never left on <html>: it
 * becomes "white" or "black" from the phone's setting, again whenever the
 * phone switches, and again if React or the picker puts "auto" back. With
 * JavaScript off, "auto" falls back to White (the :root colours).
 */
export const AUTO_THEME_SCRIPT = `(()=>{const d=document.documentElement,m=matchMedia("(prefers-color-scheme: dark)"),r=()=>m.matches?"black":"white",f=()=>{if(d.dataset.theme==="auto")d.dataset.theme=r()};f();new MutationObserver(f).observe(d,{attributes:true,attributeFilter:["data-theme"]});m.addEventListener("change",()=>{if(/(?:^|; )${THEME_COOKIE}=auto(?:;|$)/.test(document.cookie))d.dataset.theme=r()})})()`;

export const THEME_COOKIE_OPTIONS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax" as const,
  httpOnly: false,
};
