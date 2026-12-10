// Screenshots of the three interactive features in the states a reviewer needs to see,
// desktop (1440) and phone (390). The forecast is a fixture (scripts/lib/forecast-fixture.mjs);
// map tiles come from the real tile host unless OFFLINE=1.
// Run: npm run build && npm run shots:features [-- <label>]   -> .shots/<label>/features/<viewport>-<name>.png
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { mockForecast, SPRING_WEEK } from './lib/forecast-fixture.mjs';
import { serveDist } from './lib/serve-dist.mjs';

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const label = process.argv[2] ?? 'latest';
const dir = `.shots/${label}/features`;
/** A frozen week, as the live forecast looks in December: soil around zero, nothing but "wait". */
const COLD_WEEK = [
  { soil: 0.3, rain: 1.5, airMin: -3.3, airMax: 0.4 },
  { soil: 0.4, rain: 10.2, airMin: -0.1, airMax: 0.5 },
  { soil: 0.3, rain: 3.1, airMin: -0.8, airMax: 0 },
  { soil: 0.1, rain: 0.6, airMin: -5.1, airMax: -0.8 },
  { soil: -1.3, rain: 0.4, airMin: -6.7, airMax: -4.3 },
  { soil: -3, rain: 0, airMin: -7.7, airMax: -1.3 },
  { soil: -0.6, rain: 2.7, airMin: -3.9, airMax: 1.7 },
];

const { origin, close } = await serveDist();
const browser = await chromium.launch();
await mkdir(dir, { recursive: true });

try {
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    const wide = name === 'desktop';
    /** A page in a fresh context (so no place is remembered), with its own forecast. */
    const open = async (path, week = SPRING_WEEK, respond) => {
      const context = await browser.newContext({ ...viewport, viewport, reducedMotion: 'reduce', locale: 'lt-LT' });
      await mockForecast(context, { week, respond });
      if (process.env.OFFLINE) await context.route((url) => url.hostname === 'openstreetmap.org' || url.hostname.endsWith('.openstreetmap.org'), (route) => route.abort());
      const page = await context.newPage();
      await page.goto(origin + path, { waitUntil: 'networkidle' });
      return page;
    };
    const shot = async (page, file, target) => {
      await page.waitForTimeout(350);
      const options = { path: `${dir}/${name}-${file}.png` };
      if (target) await page.locator(target).first().screenshot(options);
      else await page.screenshot({ ...options, fullPage: true });
      await page.context().close();
    };
    const pick = async (page, district = 'kedainiai') => {
      await page.locator('[data-place]').selectOption(district);
      await page.waitForSelector('[data-timing][data-state="ready"], [data-timing][data-state="error"]');
    };

    // 1. Try it on 1 ha
    await shot(await open('/isbandykite-1-ha/'), 'trial-page');
    let page = await open('/isbandykite-1-ha/');
    await page.locator('#hv-crop').selectOption('maize');
    await page.locator('#hv-control').fill('8.9');
    await page.locator('#hv-treated').fill('10.4');
    await page.locator('#hv-control-moisture').fill('24');
    await page.locator('#hv-treated-moisture').fill('26');
    await shot(page, 'trial-harvest', '#harvest');
    page = await open('/isbandykite-1-ha/');
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.documentElement.classList.add('print-card'));
    await shot(page, 'trial-print');
    page = await open('/isbandykite-1-ha/');
    await page.locator('#order button[type="submit"]').click();
    await shot(page, 'trial-order-errors', '#order');

    // 2. Is it time to apply?
    await shot(await open('/ar-laikas-naudoti/'), 'timing-idle');
    page = await open('/ar-laikas-naudoti/');
    await pick(page);
    await shot(page, 'timing-spring');
    page = await open('/ar-laikas-naudoti/');
    await pick(page);
    await page.locator('[data-chart]').scrollIntoViewIfNeeded();
    const chart = await page.locator('[data-chart]').boundingBox();
    if (wide) await page.mouse.move(chart.x + chart.width * 0.52, chart.y + chart.height * 0.4);
    else {
      await page.locator('[data-chart]').focus();
      for (let i = 0; i < 80; i++) await page.keyboard.press('ArrowRight');
    }
    await shot(page, 'timing-chart-hover', '[data-chart-figure]');
    page = await open('/ar-laikas-naudoti/', COLD_WEEK);
    await pick(page);
    await page.locator('[data-chart-figure] summary').click();
    await shot(page, 'timing-cold', '[data-timing]');
    page = await open('/', COLD_WEEK);
    await pick(page);
    await shot(page, 'home-timing-cold', 'section[aria-labelledby="timing-title"]');
    page = await open('/ar-laikas-naudoti/', SPRING_WEEK, () => ({ status: 503, body: '{}' }));
    await pick(page);
    await shot(page, 'timing-error', '[data-timing]');
    page = await open('/en/time-to-apply/');
    await pick(page, 'vilnius');
    await shot(page, 'timing-spring-en', '[data-timing]');
    page = await open('/');
    await pick(page);
    await shot(page, 'home-timing', 'section[aria-labelledby="timing-title"]');
    await shot(await open('/'), 'home-timing-idle', 'section[aria-labelledby="timing-title"]');

    // 3. Trial map
    page = await open('/rezultatai/');
    await page.locator('[data-map]').scrollIntoViewIfNeeded(); // the map starts only when it is near the viewport
    await page.waitForSelector('.trial-pin');
    await shot(page, 'results-map', '#trial-map');
    page = await open('/rezultatai/');
    await page.locator('[data-map]').scrollIntoViewIfNeeded(); // the map starts only when it is near the viewport
    await page.waitForSelector('.trial-pin');
    await page.locator('.trial-pin[data-crop="rapeseed"]').first().click();
    await page.waitForSelector('.leaflet-popup');
    await shot(page, 'results-map-popup', '[data-map-block]');
    page = await open('/rezultatai/?crop=potato');
    await page.locator('[data-map]').scrollIntoViewIfNeeded(); // the map starts only when it is near the viewport
    await page.waitForSelector('.trial-pin');
    await shot(page, 'results-map-filter', '#trial-map');

    // Header: the tools menu on a wide screen, the menu button on a narrow one.
    page = await open('/');
    if (wide) await page.locator('[data-nav-group] button').click();
    else await page.locator('[data-menu-toggle]').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${dir}/${name}-header-menu.png` });
    await page.context().close();
  }
  console.log(`Feature screenshots in ${dir}/`);
} finally {
  await browser.close();
  await close();
}
