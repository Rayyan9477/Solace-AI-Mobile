/**
 * Draws every app icon from one description: the orb and rings of the start
 * page, in the app's own colours. Run after changing it:
 *
 *   node scripts/make-icons.js
 */
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");

/** @param scale - how much of the canvas the drawing fills */
const drawing = (scale, background) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" width="100%" height="100%">
  <defs>
    <radialGradient id="orb" cx="50%" cy="50%" r="50%" fx="36%" fy="34%">
      <stop offset="0%" stop-color="#E3F2E6"/>
      <stop offset="38%" stop-color="#9CC5B0"/>
      <stop offset="72%" stop-color="#6C8CFF"/>
      <stop offset="100%" stop-color="#A89BE0"/>
    </radialGradient>
  </defs>
  ${background ? '<rect x="-100" y="-100" width="200" height="200" fill="#0B1230"/>' : ""}
  <g transform="scale(${scale})" fill="none">
    <circle r="92" stroke="#A89BE0" stroke-opacity=".35" stroke-width="3"/>
    <circle r="70" stroke="#8AA3FF" stroke-opacity=".6" stroke-width="4"/>
    <circle r="46" fill="url(#orb)"/>
  </g>
</svg>`;

const ICONS = [
  { background: true, file: "public/icon-192.png", scale: 0.86, size: 192 },
  { background: true, file: "public/icon-512.png", scale: 0.86, size: 512 },
  // Phones cut these to a circle or a rounded square: keep clear of the edge.
  { background: true, file: "public/icon-maskable-512.png", scale: 0.68, size: 512 },
  { background: true, file: "public/apple-touch-icon.png", scale: 0.8, size: 180 },
  { background: true, file: "assets/icon.png", scale: 0.8, size: 1024 },
  { background: false, file: "assets/icon-foreground.png", scale: 0.58, size: 1024 },
];

(async () => {
  const browser = await chromium.launch({
    // Where another version of the browser is installed.
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  for (const { background, file, scale, size } of ICONS) {
    const page = await browser.newPage({ viewport: { height: size, width: size } });
    await page.setContent(
      `<style>html,body{background:transparent;margin:0}svg{display:block}</style>${drawing(scale, background)}`,
    );
    await page.screenshot({ omitBackground: true, path: path.join(ROOT, file) });
    await page.close();
  }
  await browser.close();
})();
