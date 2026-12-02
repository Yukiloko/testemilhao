// Renders public/icons/icon.svg into the PNG sizes iOS and the web manifest need.
// Uses the Playwright Chromium available on the machine: node scripts/generate-icons.mjs
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const dir = path.resolve(import.meta.dirname, "../public/icons");
const svg = await readFile(path.join(dir, "icon.svg"), "utf8");

const targets = [
  { file: "icon-192.png", size: 192, pad: 0, radius: true },
  { file: "icon-512.png", size: 512, pad: 0, radius: true },
  // Maskable: full-bleed background, artwork inside the 80% safe zone.
  { file: "icon-maskable-512.png", size: 512, pad: 0.1, radius: false },
  // iOS rounds the corners itself, so the touch icon is a full square.
  { file: "apple-touch-icon.png", size: 180, pad: 0, radius: false },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, pad, radius } of targets) {
  const art = radius ? svg : svg.replace('rx="112"', 'rx="0"');
  const inner = Math.round(size * (1 - pad * 2));
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:${radius ? "transparent" : "#4f46e5"};display:grid;place-items:center;width:${size}px;height:${size}px">` +
      `<div style="width:${inner}px;height:${inner}px">${art.replace("<svg ", `<svg width="${inner}" height="${inner}" `)}</div></body></html>`,
  );
  await page.screenshot({ path: path.join(dir, file), omitBackground: radius });
  console.log("wrote", file);
}
await browser.close();
