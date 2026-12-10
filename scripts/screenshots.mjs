// Full-page screenshots of every built page, desktop and phone.
// Run: npm run build && npm run shots [-- <label>]    -> .shots/<label>/<viewport>/<page>.png
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serveDist } from './lib/serve-dist.mjs';
import { listPages } from './lib/pages.mjs';

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const label = process.argv[2] ?? 'latest';
const only = process.argv[3];

const { origin, close } = await serveDist();
const browser = await chromium.launch();
try {
  const pages = (await listPages()).filter((p) => !only || p.includes(only));
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    const dir = `.shots/${label}/${name}`;
    await mkdir(dir, { recursive: true });
    const context = await browser.newContext({ ...viewport, viewport, reducedMotion: 'reduce' });
    const page = await context.newPage();
    for (const path of pages) {
      await page.goto(origin + path, { waitUntil: 'networkidle' });
      // Charts load when scrolled into view: walk the page once so every chart is drawn.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(400);
      const file = path === '/' ? 'home' : path.replace(/^\/|\/$/g, '').replaceAll('/', '_');
      await page.screenshot({ path: `${dir}/${file}.png`, fullPage: true });
    }
    await context.close();
  }
  console.log(`Screenshots of ${pages.length} pages in .shots/${label}/`);
} finally {
  await browser.close();
  await close();
}
