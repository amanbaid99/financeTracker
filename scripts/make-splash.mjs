// Makes the iPhone launch screens in public/splash: a plain background with
// the wallet from app/icon.svg in the centre. Run after changing the logo:
//   node scripts/make-splash.mjs
// Screen sizes live in lib/splash-sizes.json.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const BG = "#f4f4f6"; // the White theme's page background
// iPhone screens in CSS pixels and their pixel ratio, portrait. The app's
// layout reads the same list for the <link> tags.
const SIZES = JSON.parse(readFileSync("lib/splash-sizes.json", "utf8"));

// The wallet only: drop the icon's square background.
const svg = readFileSync("app/icon.svg", "utf8").replace(
  /<rect width="512" height="512"[^>]*\/>/,
  "",
);
const html = `<html><body style="margin:0;height:100vh;display:grid;place-items:center;background:${BG}">
<div style="width:200px;height:200px">${svg.replace("<svg ", '<svg style="width:100%;height:100%" ')}</div>
</body></html>`;

const browser = await chromium.launch();
for (const [w, h, dpr] of SIZES) {
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: dpr,
  });
  await page.setContent(html);
  await page.screenshot({ path: `public/splash/${w * dpr}x${h * dpr}.png` });
  await page.close();
}
await browser.close();
console.log(`Made ${SIZES.length} launch screens in public/splash`);
