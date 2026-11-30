// Renders the SVG icons to the PNG sizes a PWA needs, with the browser Playwright ships. Run: npm run icons
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const dir = join(__dirname, "..", "public", "icons");
const jobs = [
  ["icon.svg", "icon-192.png", 192],
  ["icon.svg", "icon-512.png", 512],
  ["icon-maskable.svg", "icon-maskable-512.png", 512],
  ["icon-maskable.svg", "apple-touch-icon.png", 180],
];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [src, out, size] of jobs) {
    const svg = readFileSync(join(dir, src), "utf8").replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`);
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await p.locator("svg").screenshot({ path: join(dir, out), omitBackground: true });
    console.log(out);
  }
  await b.close();
})();
