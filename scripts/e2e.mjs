// Browser checks on the built site (dist/): no CSP violations or script errors on any page,
// no sideways scroll on a phone, and every interactive feature still works.
// Run: npm run build && npm run e2e      (needs Chromium: npx playwright install chromium)
// While working on one feature: E2E_ONLY='map calc' npm run e2e   runs only the checks whose name matches.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { mockForecast, SPRING_VERDICTS } from './lib/forecast-fixture.mjs';
import { listPages } from './lib/pages.mjs';
import { serveDist } from './lib/serve-dist.mjs';

const DESKTOP = { width: 1440, height: 900 };
const LAPTOP = { width: 1100, height: 800 };
const PHONE = { width: 390, height: 844 };
/** 1×1 transparent PNG, served instead of real map tiles so the checks never leave this machine. */
const BLANK_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/** axe-core runs inside the page. WCAG 2.2 level AA plus axe's best-practice rules. */
const AXE_SOURCE = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const AXE_OPTIONS = { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } };

const { origin, close } = await serveDist();
const browser = await chromium.launch();
const results = [];

/**
 * A fresh page that records script errors and CSP violations, with outside requests stubbed:
 * map tiles get a blank image, the weather service gets the fixture of scripts/lib/forecast-fixture.mjs.
 * `forecast` is passed on to `mockForecast` (count the requests, answer with an error);
 * `geolocation` is the position the browser reports, with the permission granted.
 */
async function open(path, viewport = DESKTOP, { forecast = {}, geolocation } = {}) {
  const context = await browser.newContext({
    viewport, reducedMotion: 'reduce', ...(geolocation ? { geolocation, permissions: ['geolocation'] } : {}),
  });
  await context.route((url) => url.origin !== origin, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: BLANK_PNG }));
  await mockForecast(context, forecast);
  await context.addInitScript(() => {
    window.__violations = [];
    document.addEventListener('securitypolicyviolation', (event) =>
      window.__violations.push(`${event.violatedDirective}: ${event.blockedURI || event.sourceFile || 'inline'}`));
  });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(`script error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && /content security policy|refused to/i.test(message.text())) problems.push(message.text());
  });
  await page.goto(origin + path, { waitUntil: 'networkidle' });
  const done = async () => {
    problems.push(...(await page.evaluate(() => window.__violations)).map((v) => `CSP violation, ${v}`));
    await context.close();
    assert.deepEqual(problems, [], `${path}: ${problems.join(' | ')}`);
  };
  return { page, done };
}

/** Accessibility problems axe finds on the page as it is now: "rule: first element (count)". */
async function axeProblems(page) {
  await page.evaluate(AXE_SOURCE);
  const { violations } = await page.evaluate((options) => window.axe.run(document, options), AXE_OPTIONS);
  return violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')} (${v.nodes.length})`);
}

/** Only the checks whose name matches E2E_ONLY (a regular expression), when it is set. */
const only = process.env.E2E_ONLY ? new RegExp(process.env.E2E_ONLY, 'i') : null;

async function check(name, run) {
  if (only && !only.test(name)) return;
  try {
    await run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, error });
  }
}

const text = (page, selector) => page.locator(selector).first().innerText();
/** Digits of a formatted amount: "4 275 €" -> 4275. */
const amount = (value) => Number(value.replace(/[^\d,.−-]/g, '').replace('−', '-').replace(',', '.'));

try {
  const pages = await listPages();

  await check(`every page loads clean (${pages.length} pages, desktop)`, async () => {
    for (const path of pages) {
      const { page, done } = await open(path);
      // Walk the page so lazy parts (charts) run too.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 40));
        }
      });
      await page.waitForLoadState('networkidle');
      assert.ok(await page.locator('#preview-banner').isVisible(), `${path}: preview banner is missing`);
      await done();
    }
  });

  await check('no sideways scroll on a phone', async () => {
    for (const path of pages) {
      const { page, done } = await open(path, PHONE);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 0, `${path}: page is ${overflow}px wider than the screen`);
      await done();
    }
  });

  await check('accessibility: axe finds nothing on any page, desktop and phone', async () => {
    const problems = [];
    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      for (const path of pages) {
        const { page, done } = await open(path, viewport);
        // Charts are drawn when they scroll into view: draw them all before the scan.
        await page.evaluate(() => document.querySelectorAll('canvas').forEach((canvas) => canvas.scrollIntoView()));
        await page.waitForLoadState('networkidle');
        problems.push(...(await axeProblems(page)).map((problem) => `${path} (${name}) ${problem}`));
        await done();
      }
    }
    assert.deepEqual(problems, [], problems.join('\n'));
  });

  await check('banner: dismiss is remembered', async () => {
    const { page, done } = await open('/');
    await page.locator('[data-dismiss-banner]').click();
    assert.equal(await page.locator('#preview-banner').isVisible(), false);
    await page.goto(origin + '/apie/');
    assert.equal(await page.locator('#preview-banner').isVisible(), false, 'banner is back after navigation');
    await done();
  });

  await check('language switch keeps the page', async () => {
    const { page, done } = await open('/rezultatai/');
    await page.locator('header a[hreflang="en"]').click();
    await page.waitForURL('**/en/results/');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await page.locator('header a[hreflang="lt"]').click();
    await page.waitForURL('**/rezultatai/');
    await done();
  });

  await check('menu button replaces the menu below 1280 px', async () => {
    for (const viewport of [LAPTOP, PHONE]) {
      const { page, done } = await open('/', viewport);
      const toggle = page.locator('[data-menu-toggle]');
      const panel = page.locator('[data-mobile-nav]');
      assert.ok(await toggle.isVisible(), 'menu button is hidden');
      assert.equal(await page.locator('header nav:not([data-mobile-nav])').isVisible(), false, 'wide menu shows too');
      await toggle.click();
      assert.ok(await panel.isVisible());
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      await page.keyboard.press('Escape');
      assert.equal(await panel.isVisible(), false);
      await done();
    }
    const { page, done } = await open('/');
    assert.equal(await page.locator('[data-menu-toggle]').isVisible(), false, 'menu button shows on a wide screen');
    assert.ok(await page.locator('header nav:not([data-mobile-nav])').isVisible());
    await done();
  });

  await check('tools menu: lists the three tools, closes on Escape and on a click elsewhere, works with the keyboard', async () => {
    const hrefs = (locator) => locator.evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    const { page, done } = await open('/');
    const button = page.locator('[data-nav-group] button');
    const panel = page.locator('#nav-tools');
    assert.equal(await panel.isVisible(), false, 'the list is open on load');
    await button.click();
    assert.ok(await panel.isVisible());
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await hrefs(panel.locator('a')), ['/ar-laikas-naudoti/', '/skaiciuokle/', '/zemelapyje/']);
    await page.keyboard.press('Escape');
    assert.equal(await panel.isVisible(), false, 'Escape leaves it open');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-controls')), 'nav-tools', 'focus is not back on the button');
    await button.click();
    await page.locator('h1').click();
    assert.equal(await panel.isVisible(), false, 'a click elsewhere leaves it open');
    await button.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), '/ar-laikas-naudoti/');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/ar-laikas-naudoti/');
    assert.equal(await page.locator('[data-nav-group] button').getAttribute('data-current'), '', 'the group is not marked on a tool page');
    assert.equal(await page.locator('#nav-tools a[aria-current="page"]').count(), 1);
    await done();

    // Below 1280 px the same pages are behind the menu button, as a flat list.
    const narrow = await open('/', LAPTOP);
    await narrow.page.locator('[data-menu-toggle]').click();
    const links = await hrefs(narrow.page.locator('[data-mobile-nav] a'));
    for (const href of ['/isbandykite-1-ha/', '/ar-laikas-naudoti/', '/skaiciuokle/', '/zemelapyje/', '/rezultatai/']) {
      assert.ok(links.includes(href), `${href} is not in the menu`);
    }
    await narrow.done();
  });

  await check('time to apply: nothing is asked before a place is picked; verdicts, chart, table, cache', async () => {
    const requests = [];
    const { page, done } = await open('/ar-laikas-naudoti/', DESKTOP, { forecast: { onRequest: (url) => requests.push(url) } });
    const ready = () => page.waitForSelector('[data-timing][data-state="ready"]');
    assert.equal(await page.locator('[data-timing]').getAttribute('data-state'), 'idle');
    assert.equal(requests.length, 0, 'the weather service was asked before a place was picked');
    assert.equal(await page.locator('[data-week]').isVisible(), false);

    await page.locator('[data-place]').selectOption('kedainiai');
    await ready();
    assert.equal(requests.length, 1);
    const [url] = requests;
    assert.equal(url.origin + url.pathname, 'https://api.open-meteo.com/v1/forecast');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      latitude: '55.29', longitude: '23.97', hourly: 'soil_temperature_6cm,precipitation',
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum', timezone: 'Europe/Vilnius', forecast_days: '7',
    });

    // The first day of the fixture is today: 6.4 °C, too cold.
    assert.match(await text(page, '[data-out="heading"]'), /^Kėdainiai, /);
    assert.equal(amount(await text(page, '[data-out="soil"]')), 6.4);
    assert.equal(await page.locator('[data-today-verdict]').getAttribute('data-verdict'), 'wait');
    assert.equal((await text(page, '[data-today-verdict]')).trim(), 'Dar palaukite');
    assert.match(await text(page, '[data-out="reason"]'), /6,4\s°C/);
    assert.match(await text(page, '[data-out="next"]'), /^Artimiausia tinkama diena: /);
    assert.ok(await page.locator('[data-today-verdict] [data-verdict-icon="wait"]').isVisible(), 'the verdict has no icon');
    assert.equal(await page.locator('[data-today-verdict] [data-verdict-icon]:visible').count(), 1);
    assert.deepEqual(await page.locator('[data-day]').evaluateAll((cells) => cells.map((cell) => cell.dataset.verdict)), SPRING_VERDICTS);
    assert.equal(await page.locator('[data-day][aria-current="date"]').count(), 1);
    assert.match(await text(page, '[data-live]'), /Dar palaukite/);

    // The chart: one line, a bar for each of the four wet days, and figures by keyboard.
    assert.equal(await page.locator('[data-chart] svg path.fc-line').count(), 1);
    assert.equal(await page.locator('[data-chart] svg path.fc-bar').count(), 4);
    assert.match(await text(page, '[data-out="summary"]'), /^Kėdainiai, 7 dienų prognozė/);
    await page.locator('[data-chart]').focus();
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('.fc-tip').isVisible(), 'no tooltip after an arrow key');
    assert.match(await text(page, '[data-chart-live]'), /Dirva: \d/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.fc-tip').isVisible(), false);

    // The same figures as a table.
    await page.locator('[data-chart-figure] summary').click();
    assert.equal(await page.locator('[data-day-row]:visible').count(), 7);
    assert.match(await text(page, '[data-day-row="3"]'), /Lietaus rizika[\s\S]*14,6\smm/);

    const credit = page.locator('[data-timing] a[href="https://open-meteo.com/"]');
    assert.equal(await credit.getAttribute('rel'), 'noopener noreferrer');
    assert.match(await text(page, '[data-out="updated"]'), /^Atnaujinta \d\d:\d\d$/);

    // One request per place per hour: going back to a place asks nothing.
    await page.locator('[data-place]').selectOption('vilnius');
    await page.waitForFunction(() => document.querySelector('[data-out="heading"]')?.textContent?.startsWith('Vilnius'));
    assert.equal(requests.length, 2);
    await page.locator('[data-place]').selectOption('kedainiai');
    await page.waitForFunction(() => document.querySelector('[data-out="heading"]')?.textContent?.startsWith('Kėdainiai'));
    assert.equal(requests.length, 2, 'the cached forecast was asked for again');

    // The home page shows the place picked here, from the same cache.
    await page.goto(origin + '/');
    await ready();
    assert.equal(await page.locator('[data-place]').inputValue(), 'kedainiai');
    assert.equal(requests.length, 2);
    assert.equal(await page.locator('[data-day]:visible').count(), 7);
    assert.equal(await page.locator('[data-chart]').count(), 0, 'the home widget draws a chart');
    await done();
  });

  await check('time to apply: a clear message when the forecast cannot be shown, and a retry', async () => {
    const message = (page) => text(page, '[data-message]');
    const failed = (page) => page.waitForSelector('[data-timing][data-state="error"]');

    let down = true;
    const service = await open('/ar-laikas-naudoti/', PHONE, { forecast: { respond: () => (down ? { status: 503, body: '{}' } : null) } });
    await service.page.locator('[data-place]').selectOption('alytus');
    await failed(service.page);
    assert.equal(await message(service.page), 'Orų tarnyba neatsako. Pabandykite po kelių minučių.');
    assert.equal(await service.page.locator('[data-week]').isVisible(), false);
    down = false;
    await service.page.locator('[data-retry]').click();
    await service.page.waitForSelector('[data-timing][data-state="ready"]');
    assert.equal(await service.page.locator('[data-retry]').isVisible(), false);
    await service.done();

    // An answer in another shape is refused whole; nothing from it reaches the page.
    const hostile = JSON.stringify({ hourly: { time: ['<img src=x onerror=alert(1)>'], soil_temperature_6cm: ['<b>9</b>'], precipitation: [0] }, daily: { time: ['<script>alert(1)</script>'] } });
    const broken = await open('/ar-laikas-naudoti/', DESKTOP, { forecast: { respond: () => ({ body: hostile }) } });
    await broken.page.locator('[data-place]').selectOption('alytus');
    await failed(broken.page);
    assert.match(await message(broken.page), /^Orų tarnybos atsakymo perskaityti nepavyko/);
    assert.equal(await broken.page.locator('[data-timing] img, [data-timing] b').count(), 0);
    assert.equal(await broken.page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('agrommm-forecast:')).length), 0, 'a refused answer was cached');
    await broken.done();

    const notJson = await open('/ar-laikas-naudoti/', DESKTOP, { forecast: { respond: () => ({ body: '<html>maintenance</html>' }) } });
    await notJson.page.locator('[data-place]').selectOption('alytus');
    await failed(notJson.page);
    assert.match(await message(notJson.page), /^Orų tarnybos atsakymo perskaityti nepavyko/);
    await notJson.done();

    // An answer far over the size limit (200 kB) is refused, even when it is valid JSON.
    const oversized = JSON.stringify({ padding: 'x'.repeat(300_000) });
    const huge = await open('/ar-laikas-naudoti/', DESKTOP, { forecast: { respond: () => ({ body: oversized }) } });
    await huge.page.locator('[data-place]').selectOption('alytus');
    await failed(huge.page);
    assert.match(await message(huge.page), /^Orų tarnybos atsakymo perskaityti nepavyko/);
    await huge.done();

    const offline = await open('/en/time-to-apply/');
    await offline.page.context().setOffline(true);
    await offline.page.locator('[data-place]').selectOption('alytus');
    await failed(offline.page);
    assert.equal(await message(offline.page), 'You are offline. Reconnect and try again.');
    await offline.page.context().setOffline(false);
    await offline.page.locator('[data-retry]').click();
    await offline.page.waitForSelector('[data-timing][data-state="ready"]');
    assert.equal((await text(offline.page, '[data-today-verdict]')).trim(), 'Wait');
    await offline.done();
  });

  await check('filled states: axe finds nothing and nothing overflows with a forecast, an error, a popup and a result', async () => {
    const problems = [];
    const scan = async (page, name) => {
      problems.push(...(await axeProblems(page)).map((problem) => `${name}: ${problem}`));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 0) problems.push(`${name}: page is ${overflow}px wider than the screen`);
    };
    for (const [size, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      for (const path of ['/ar-laikas-naudoti/', '/en/']) {
        const { page, done } = await open(path, viewport);
        await page.locator('[data-place]').selectOption('kaunas');
        await page.waitForSelector('[data-timing][data-state="ready"]');
        await page.locator('[data-chart-figure] summary').click({ timeout: 2000 }).catch(() => {}); // the home widget has no table
        await scan(page, `${path} with a forecast (${size})`);
        await done();
      }

      const failed = await open('/ar-laikas-naudoti/', viewport, { forecast: { respond: () => ({ status: 503, body: '{}' }) } });
      await failed.page.locator('[data-place]').selectOption('kaunas');
      await failed.page.waitForSelector('[data-timing][data-state="error"]');
      await scan(failed.page, `forecast error (${size})`);
      await failed.done();

      const map = await open('/rezultatai/', viewport);
      await map.page.locator('[data-map]').scrollIntoViewIfNeeded(); // on a phone the map starts only when it is near
      await map.page.waitForSelector('.trial-pin');
      await map.page.locator('.trial-pin').first().focus();
      await map.page.keyboard.press('Enter');
      await map.page.waitForSelector('.leaflet-popup');
      await scan(map.page, `trial map with a popup (${size})`);
      await map.done();

      const harvest = await open('/isbandykite-1-ha/', viewport);
      await harvest.page.locator('#hv-control').fill('6.2');
      await harvest.page.locator('#hv-treated').fill('5.9');
      await harvest.page.locator('#hv-treated').blur();
      await scan(harvest.page, `harvest result with a loss (${size})`);
      await harvest.done();
    }
    assert.deepEqual(problems, [], problems.join('\n'));
  });

  await check('without JavaScript: the trial map and its filter are left out, the table is complete', async () => {
    const context = await browser.newContext({ viewport: DESKTOP, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(origin + '/rezultatai/');
    assert.equal(await page.locator('[data-map-block]').isVisible(), false, 'an empty map is shown');
    assert.equal(await page.locator('button[data-show]:visible').count(), 0, 'dead "show on the map" buttons are shown');
    assert.equal(await page.locator('tr[data-trial]:visible').count(), 12);
    await context.close();
  });

  await check('time to apply: "use my location" sends two decimals, and only from inside Lithuania', async () => {
    const requests = [];
    const forecast = { onRequest: (url) => requests.push(url) };
    const { page, done } = await open('/en/time-to-apply/', DESKTOP, { forecast, geolocation: { latitude: 54.687157, longitude: 25.279652 } });
    assert.ok(await page.locator('#timing-privacy').isVisible(), 'no privacy note beside the button');
    await page.locator('[data-locate]').click();
    await page.waitForSelector('[data-timing][data-state="ready"]');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].searchParams.get('latitude'), '54.69');
    assert.equal(requests[0].searchParams.get('longitude'), '25.28');
    assert.match(await text(page, '[data-out="heading"]'), /^Your location, /);
    const stored = await page.evaluate(() => Object.entries(sessionStorage).flat().join(' '));
    assert.ok(stored.includes('g:54.69,25.28'), 'the rounded place is not remembered for the session');
    assert.ok(!/54\.68|25\.27/.test(stored), 'the exact position was stored');
    assert.equal(await page.evaluate(() => Object.keys(localStorage).some((key) => key.includes('forecast'))), false, 'the place outlives the session');
    await done();

    const abroad = await open('/en/time-to-apply/', DESKTOP, { forecast, geolocation: { latitude: 52.52, longitude: 13.405 } });
    await abroad.page.locator('[data-locate]').click();
    await abroad.page.waitForSelector('[data-timing][data-state="error"]');
    assert.equal(await text(abroad.page, '[data-message]'), 'The forecast covers Lithuania. Pick a district centre from the list.');
    assert.equal(await abroad.page.locator('[data-retry]').isVisible(), false);
    assert.equal(requests.length, 1, 'a position outside Lithuania was sent to the weather service');
    await abroad.done();
  });

  await check('trial map: a pin per trial, the crop filter narrows map and table, pins open from the keyboard', async () => {
    const { page, done } = await open('/rezultatai/');
    const pins = page.locator('.trial-pin');
    const rows = page.locator('tr[data-trial]:visible');
    await page.waitForSelector('.trial-pin');
    assert.equal(await pins.count(), 12);
    assert.equal(await rows.count(), 12);
    assert.match(await text(page, '.leaflet-control-attribution'), /OpenStreetMap/);
    assert.equal(await page.locator('.leaflet-control-attribution a[href="https://www.openstreetmap.org/copyright"]').count(), 1);
    assert.ok((await pins.first().getAttribute('aria-label')).length > 10, 'a pin has no name');

    await page.locator('label[data-crop="potato"]').click();
    assert.equal(await pins.count(), 2);
    assert.deepEqual(await pins.evaluateAll((all) => all.map((pin) => pin.dataset.crop)), ['potato', 'potato']);
    assert.equal(await rows.count(), 2);
    assert.deepEqual(await rows.evaluateAll((all) => all.map((row) => row.dataset.crop)), ['potato', 'potato']);
    assert.equal(await text(page, '[data-count]'), 'Rodoma bandymų: 2 iš 12');
    assert.match(page.url(), /\/rezultatai\/\?crop=potato$/);

    // A pin is a button: Enter opens its popup, focus moves in, Escape closes it and gives focus back.
    await pins.first().focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('.leaflet-popup');
    const popup = await text(page, '.leaflet-popup');
    assert.match(popup, /Bulvėms/);
    assert.match(popup, /Pavyzdiniai duomenys/);
    assert.match(popup, /33,1\st\/ha[\s\S]*38\st\/ha[\s\S]*\+15\s%/);
    assert.ok(await page.evaluate(() => !!document.activeElement?.closest('.leaflet-popup')), 'focus did not move into the popup');
    assert.equal(await page.locator('.leaflet-popup-close-button').getAttribute('aria-label'), 'Uždaryti');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.leaflet-popup', { state: 'detached' });
    assert.ok(await page.evaluate(() => document.activeElement?.classList.contains('trial-pin')), 'focus did not return to the pin');

    // From the table to the map.
    await page.locator('label:has(input[value="all"])').click();
    assert.equal(await pins.count(), 12);
    assert.match(page.url(), /\/rezultatai\/$/);
    await page.locator('button[data-show="8"]').click();
    await page.waitForSelector('.leaflet-popup');
    assert.match(await text(page, '.leaflet-popup'), /Varėnos r\., 2024/);
    await done();

    const prefiltered = await open('/en/results/?crop=hemp');
    await prefiltered.page.waitForSelector('.trial-pin');
    assert.equal(await prefiltered.page.locator('.trial-pin').count(), 2);
    assert.ok(await prefiltered.page.locator('input[name="trial-crop"][value="hemp"]').isChecked());
    assert.equal(await text(prefiltered.page, '[data-count]'), 'Showing 2 of 12 trials');
    await prefiltered.done();

    // On a phone the map is small: it must move so that every pin's popup is whole.
    const phone = await open('/rezultatai/', PHONE);
    await phone.page.locator('[data-map]').scrollIntoViewIfNeeded(); // the map starts only when it is near
    await phone.page.waitForSelector('.trial-pin');
    for (let i = 0; i < 12; i++) {
      await phone.page.locator('.trial-pin').nth(i).focus();
      await phone.page.keyboard.press('Enter');
      await phone.page.waitForSelector('.leaflet-popup');
      await phone.page.waitForTimeout(500); // the map's own pan
      const cut = await phone.page.evaluate(() => {
        const map = document.querySelector('[data-map]').getBoundingClientRect();
        const popup = document.querySelector('.leaflet-popup-content-wrapper').getBoundingClientRect();
        return Math.round(Math.max(map.top - popup.top, map.left - popup.left, popup.right - map.right, 0));
      });
      assert.equal(cut, 0, `pin ${i}: ${cut}px of its popup is outside the map`);
      await phone.page.keyboard.press('Escape');
      await phone.page.waitForSelector('.leaflet-popup', { state: 'detached' });
    }
    await phone.done();

    const hostile = await open('/rezultatai/?crop=%22%5D%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E');
    await hostile.page.waitForSelector('.trial-pin');
    assert.equal(await hostile.page.locator('.trial-pin').count(), 12);
    assert.ok(await hostile.page.locator('input[name="trial-crop"][value="all"]').isChecked());
    await hostile.done();
  });

  await check('harvest calculator: difference, moisture, a loss, limits, the print card', async () => {
    const { page, done } = await open('/isbandykite-1-ha/');
    const out = async (key) => amount(await text(page, `[data-out="${key}"]`));
    // Opens with the example trial worked out: 6.8 and 7.7 t/ha at 200 €/t, supplement 45 €/ha.
    assert.equal(await out('diff'), 0.9);
    assert.equal(await out('value'), 180);
    assert.equal(await out('net'), 135);

    await page.locator('#hv-control').fill('8');
    await page.locator('#hv-treated').fill('10');
    assert.equal(await out('diff'), 2);
    assert.match(await text(page, '[data-out="pct"]'), /^\+25\s%$/);
    assert.equal(await out('value'), 400);
    assert.equal(await out('net'), 355);
    assert.equal(await page.locator('[data-result]').getAttribute('data-sign'), 'gain');

    // A wetter treated strip weighs more: 10 t at 20 % is 9.3 t at the control strip's 14 %.
    await page.locator('#hv-control-moisture').fill('14');
    assert.equal(await out('diff'), 2, 'one moisture alone changed the result');
    await page.locator('#hv-treated-moisture').fill('20');
    assert.equal(await out('diff'), 1.3);
    assert.match(await text(page, '[data-out="note"]'), /14\s%\): 9,3\st\/ha/);

    // A loss is shown as a loss.
    await page.locator('#hv-treated-moisture').fill('');
    await page.locator('#hv-treated').fill('7');
    assert.match(await text(page, '[data-out="diff"]'), /^−1\st\/ha$/);
    assert.equal(await page.locator('[data-result]').getAttribute('data-sign'), 'loss');
    assert.equal(await out('net'), -245);

    // Another crop brings its example price; the visitor's own yields stay.
    await page.locator('#hv-crop').selectOption('potato');
    assert.equal(await page.locator('#hv-price').inputValue(), '180');
    assert.equal(await page.locator('#hv-control').inputValue(), '8');
    assert.equal(await out('cost'), 90);
    assert.match(await text(page, '[data-out="crop"]'), /Bulvėms/);

    // The error waits until the field is left; the last figures stay, greyed out, and cannot be printed.
    await page.locator('#hv-control').fill('0');
    assert.equal(await page.locator('#hv-yield-error').isVisible(), false, 'the error shows while still typing');
    await page.locator('#hv-control').blur();
    assert.ok(await page.locator('#hv-yield-error').isVisible());
    assert.equal(await page.locator('#hv-control').getAttribute('aria-invalid'), 'true');
    assert.ok(await page.locator('[data-print]').isDisabled());
    await page.locator('#hv-control').fill('8');
    assert.equal(await page.locator('#hv-yield-error').isVisible(), false);

    // A price above the limit: the same, with its own message.
    await page.locator('#hv-price').fill('99999');
    await page.locator('#hv-price').blur();
    assert.match(await text(page, '#hv-price-error'), /nuo 0 iki 5\s000 €\/t/);
    assert.equal(await page.locator('#hv-price').getAttribute('aria-invalid'), 'true');
    assert.ok(await page.locator('[data-print]').isDisabled());
    assert.equal(await out('cost'), 90, 'the figures of a refused price were shown');
    await page.locator('#hv-price').fill('180');
    assert.equal(await page.locator('#hv-price-error').isVisible(), false);
    assert.equal(await page.locator('[data-print]').isDisabled(), false);

    await page.evaluate(() => {
      window.__printed = 0;
      window.print = () => { window.__printed += 1; };
    });
    await page.locator('[data-print]').click();
    assert.equal(await page.evaluate(() => window.__printed), 1);
    assert.ok(await page.evaluate(() => document.documentElement.classList.contains('print-card')));
    assert.match(await page.locator('[data-out="date"]').textContent(), /\d{4}/);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('print-card')), false);

    // On paper: the card, and nothing else of the page.
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.documentElement.classList.add('print-card'));
    assert.ok(await page.locator('[data-print-card]').isVisible());
    assert.equal(await page.locator('#hv-control').isVisible(), false);
    assert.equal(await page.locator('h1').isVisible(), false);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight < 1200), 'the printed card is followed by empty pages');
    await done();
  });

  await check('test pack order: needs a name, a contact and a district; shows the thank-you; sends nothing', async () => {
    const sent = [];
    const { page, done } = await open('/isbandykite-1-ha/?crop=maize&ha=1');
    page.on('request', (request) => {
      if (request.method() !== 'GET') sent.push(request.url());
    });
    const submit = page.locator('#order button[type="submit"]');
    assert.equal(await page.locator('#order-crop').inputValue(), 'maize');
    assert.equal(await page.locator('#order-district option').count(), 56);
    await submit.click();
    for (const field of ['name', 'phone', 'district']) assert.ok(await page.locator(`#order-${field}-error`).isVisible(), `no error on ${field}`);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'order-name');
    await page.locator('#order-name').fill('Jonas');
    await page.locator('#order-phone').fill('+370 600 00000');
    await page.locator('#order-district').selectOption('alytus');
    await page.locator('#order-month').selectOption('4');
    await submit.click();
    assert.ok(await page.locator('#order [data-success]').isVisible());
    assert.match(await text(page, '#order [data-success]'), /forma nieko neišsiunčia/);
    assert.ok(page.url().includes('/isbandykite-1-ha/'), 'the form navigated away');
    assert.deepEqual(sent, []);
    await done();
  });

  await check('downloads: the strip-trial guide is a PDF in both languages', async () => {
    for (const lang of ['lt', 'en']) {
      const response = await fetch(`${origin}/downloads/agrommm-strip-trial-guide-${lang}.pdf`);
      assert.equal(response.status, 200);
      assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    }
  });

  await check('carousel: buttons move the status', async () => {
    const { page, done } = await open('/');
    assert.equal(await text(page, '[data-status]'), '1 iš 4');
    await page.locator('[data-next]').click();
    assert.equal(await text(page, '[data-status]'), '2 iš 4');
    await page.locator('[data-prev]').click();
    await page.locator('[data-prev]').click();
    assert.equal(await text(page, '[data-status]'), '4 iš 4');
    await done();
  });

  await check('calculator: maths, limits and URL prefill', async () => {
    const { page, done } = await open('/skaiciuokle/');
    // Grand Mix, 100 ha: 10 kg = 10 packs × 450 € − 5 % = 4 275 €
    assert.equal(amount(await text(page, '[data-out="total"]')), 4275);
    await page.locator('#ha').fill('30');
    assert.match(await text(page, '[data-out="packs"]'), /^3\s/);
    assert.equal(amount(await text(page, '[data-out="total"]')), 1350);
    await page.locator('label[data-crop="potato"]').click();
    assert.equal(amount(await text(page, '[data-out="total"]')), 2700);
    assert.match(await page.locator('[data-quote]').getAttribute('href'), /\?crop=potato&ha=30#ask$/);
    // The address follows the choice, so the calculation can be shared as a link.
    assert.match(page.url(), /\/skaiciuokle\/\?crop=potato&ha=30$/);
    // The error waits until the field is left, then clears as soon as the value is right.
    await page.locator('#ha').fill('0');
    assert.equal(await page.locator('#ha-error').isVisible(), false, 'the error shows while still typing');
    await page.locator('#ha').blur();
    assert.ok(await page.locator('#ha-error').isVisible());
    assert.equal(await page.locator('#ha').getAttribute('aria-invalid'), 'true');
    await page.locator('#ha').fill('300');
    assert.equal(await page.locator('#ha-error').isVisible(), false);
    assert.equal(amount(await text(page, '[data-out="total"]')), 60 * 450 * 0.9);
    await done();

    const prefilled = await open('/skaiciuokle/?crop=maize&ha=120');
    assert.ok(await prefilled.page.locator('input[name="crop"][value="maize"]').isChecked());
    assert.equal(await prefilled.page.locator('#ha').inputValue(), '120');
    await prefilled.done();

    const hostile = await open('/skaiciuokle/?crop=%22%5D%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&ha=1e9');
    assert.ok(await hostile.page.locator('input[name="crop"][value="grand-mix"]').isChecked());
    assert.equal(await hostile.page.locator('#ha').inputValue(), '100');
    await hostile.done();
  });

  await check('map calculation: budget, slider, drawing a field', async () => {
    const { page, done } = await open('/zemelapyje/');
    await page.waitForSelector('.leaflet-container path.field-shape');
    const exampleArea = amount(await text(page, '[data-out="mapArea"]'));
    assert.ok(exampleArea > 10, `example field area is ${exampleArea}`);
    assert.equal(await page.locator('#fc-ha').inputValue(), String(exampleArea));

    // 10 ha of Grand Mix at 6.5 t/ha × 200 €/t, +20 %: extra 13 t = 2 600 €, supplement 450 €, surplus +2 150 €
    await page.locator('#fc-ha').fill('10');
    assert.equal(amount(await text(page, '[data-out="extraRevenue"]')), 2600);
    assert.equal(amount(await text(page, '[data-out="supplementCost"]')), 450);
    assert.equal(amount(await text(page, '[data-out="surplus"]')), 2150);
    assert.equal(amount(await text(page, '[data-out="withoutProfit"]')), 10 * (6.5 * 200 - 950));
    await page.locator('#fc-gain').fill('30');
    assert.equal(amount(await text(page, '[data-out="extraRevenue"]')), 3900);
    assert.match(await text(page, '[data-out="gain"]'), /^30/);
    await page.locator('label[data-crop="potato"]').click();
    assert.equal(await page.locator('#fc-yield').inputValue(), '30');
    assert.match(await page.locator('[data-quote]').getAttribute('href'), /\?crop=potato&ha=10#ask$/);
    const width = await page.locator('[data-bar="withRevenue"]').evaluate((el) => el.getBoundingClientRect().width);
    assert.ok(width > 0, 'bars are not drawn');

    // Draw a triangle.
    await page.locator('[data-act="draw"]').click();
    assert.ok(await page.locator('[data-act="finish"]').isVisible());
    const box = await page.locator('[data-map]').boundingBox();
    for (const [x, y] of [[0.3, 0.3], [0.7, 0.35], [0.5, 0.7]]) {
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    }
    await page.locator('[data-act="finish"]').click();
    await page.waitForSelector('.leaflet-container path.field-shape');
    const drawnArea = amount(await text(page, '[data-out="mapArea"]'));
    assert.ok(drawnArea > 0 && drawnArea !== exampleArea, `drawn area is ${drawnArea}`);
    assert.equal(await page.locator('#fc-ha').inputValue(), String(drawnArea));

    // Corners clicked out of order (a "bow tie"): no field, a message, and the corners start again.
    await page.locator('[data-act="draw"]').click();
    for (const [x, y] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) {
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    }
    await page.locator('[data-act="finish"]').click();
    assert.match(await text(page, '[data-hint]'), /^Kraštinės susikerta/);
    assert.ok(await page.locator('[data-hint][data-error]').isVisible());
    assert.equal(await page.locator('.leaflet-container path.field-shape').count(), 0);
    assert.equal(await page.locator('.leaflet-container .field-corner').count(), 0);
    assert.ok(await page.locator('[data-act="finish"]').isVisible(), 'drawing stopped');
    assert.equal(await page.locator('#fc-ha').inputValue(), String(drawnArea), 'the area of the bow tie was used');
    for (const [x, y] of [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]]) {
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    }
    await page.locator('[data-act="finish"]').click();
    await page.waitForSelector('.leaflet-container path.field-shape');
    assert.equal(await page.locator('[data-hint][data-error]').count(), 0);
    assert.ok(amount(await text(page, '[data-out="mapArea"]')) > drawnArea, 'the square is not larger than the triangle inside it');

    await page.locator('[data-act="clear"]').click();
    assert.equal(await page.locator('.leaflet-container path.field-shape').count(), 0);
    await page.locator('[data-act="example"]').click();
    assert.equal(amount(await text(page, '[data-out="mapArea"]')), exampleArea);
    await done();
  });

  await check('Trusted Types: Leaflet draws, and no other string becomes HTML or a script', async () => {
    /** Tries each way of turning a string into markup or code; says what the browser did. */
    const attempts = (page) => page.evaluate(() => {
      const outcome = (write) => {
        try {
          write();
          return 'allowed';
        } catch (error) {
          return error.name;
        }
      };
      const div = document.createElement('div');
      return {
        innerHTML: outcome(() => { div.innerHTML = '<img src="x" alt="">'; }),
        insertAdjacentHTML: outcome(() => div.insertAdjacentHTML('beforeend', '<b>x</b>')),
        scriptText: outcome(() => { document.createElement('script').textContent = 'window.__ran = 1'; }),
        otherPolicy: outcome(() => window.trustedTypes.createPolicy('other', { createHTML: (s) => s })),
      };
    });
    const refused = { innerHTML: 'TypeError', insertAdjacentHTML: 'TypeError', scriptText: 'TypeError', otherPolicy: 'TypeError' };

    for (const path of ['/zemelapyje/', '/']) {
      const context = await browser.newContext({ viewport: DESKTOP });
      await context.route((url) => url.origin !== origin, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: BLANK_PNG }));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(origin + path, { waitUntil: 'networkidle' });
      if (path === '/zemelapyje/') {
        // Leaflet's own strings pass the policy: buttons, credit line, the field.
        await page.waitForSelector('.leaflet-container path.field-shape');
        assert.equal(await page.locator('.leaflet-control-zoom-in span').textContent(), '+');
        assert.match(await page.locator('.leaflet-control-attribution').innerText(), /Leaflet.*Esri/s);
      }
      assert.deepEqual(errors, [], `${path}: script errors before the attempts`);
      assert.deepEqual(await attempts(page), refused, path);
      assert.equal(await page.evaluate(() => window.__ran), undefined);
      await context.close();
    }
  });

  await check('map calculation: limits, and the largest field still fits a phone', async () => {
    const { page, done } = await open('/en/map-calculation/', PHONE);
    await page.waitForSelector('.leaflet-container path.field-shape');
    const result = page.locator('[data-result]');
    const greyed = () => result.evaluate((el) => el.classList.contains('opacity-50'));

    // An area above 10 000 ha: the error waits until the field is left, the last figures stay greyed out.
    await page.locator('#fc-ha').fill('10');
    const surplus = await text(page, '[data-out="surplus"]');
    await page.locator('#fc-ha').fill('20000');
    assert.equal(await page.locator('#fc-ha-error').isVisible(), false, 'the error shows while still typing');
    assert.ok(await greyed());
    assert.equal(await text(page, '[data-out="surplus"]'), surplus, 'the figures of a refused area were shown');
    await page.locator('#fc-ha').blur();
    assert.equal(await text(page, '#fc-ha-error'), 'Enter an area from 0 to 10,000 ha.');
    assert.equal(await page.locator('#fc-ha').getAttribute('aria-invalid'), 'true');
    assert.doesNotMatch(await page.locator('[data-quote]').getAttribute('href'), /ha=/);
    await page.locator('#fc-ha').fill('10');
    assert.equal(await page.locator('#fc-ha-error').isVisible(), false);
    assert.equal(await greyed(), false);

    for (const [field, value, message] of [['#fc-yield', '151', /^Enter a yield from 0 to 150 t\/ha\.$/], ['#fc-price', '5001', /^Enter a price from 0 to 5,000 €\/t\.$/]]) {
      const before = await page.locator(field).inputValue();
      await page.locator(field).fill(value);
      await page.locator(field).blur();
      assert.match(await text(page, `${field}-error`), message);
      assert.ok(await greyed());
      await page.locator(field).fill(before);
      assert.equal(await page.locator(`${field}-error`).isVisible(), false);
    }

    // Every limit at its highest, with the largest gain: each amount stays inside its card.
    await page.locator('#fc-ha').fill('10000');
    await page.locator('#fc-yield').fill('150');
    await page.locator('#fc-price').fill('5000');
    await page.locator('#fc-gain').fill(await page.locator('#fc-gain').getAttribute('max'));
    assert.equal(await greyed(), false);
    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll('[data-result] [data-out]')]
        .filter((el) => {
          const card = el.closest('.rounded-2xl, .rounded-3xl');
          const box = el.getBoundingClientRect();
          const outer = card.getBoundingClientRect();
          return el.scrollWidth > el.clientWidth + 1 || box.right > outer.right + 0.5 || box.left < outer.left - 0.5;
        })
        .map((el) => `${el.dataset.out}: ${el.textContent}`));
    assert.deepEqual(overflowing, []);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the page scrolls sideways');
    await done();
  });

  await check('forms: validation, success, URL prefill whitelist', async () => {
    const { page, done } = await open('/kontaktai/?crop=maize&ha=50&name=%3Cscript%3Ealert(1)%3C%2Fscript%3E&message=spam');
    assert.equal(await page.locator('#ask-crop').inputValue(), 'maize');
    assert.equal(await page.locator('#ask-ha').inputValue(), '50');
    assert.equal(await page.locator('#ask-name').inputValue(), '', 'name was filled from the URL');
    assert.equal(await page.locator('#ask-message').inputValue(), '', 'message was filled from the URL');

    await page.locator('form[data-demo-form] button[type="submit"]').click();
    assert.ok(await page.locator('#ask-name-error').isVisible());
    assert.ok(await page.locator('#ask-phone-error').isVisible());
    assert.ok(await page.locator('#ask-message-error').isVisible());
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'ask-name');

    await page.locator('#ask-name').fill('Jonas');
    await page.locator('#ask-message').fill('120 ha kviečių');
    await page.locator('#ask-email').fill('ne-pastas');
    await page.locator('form[data-demo-form] button[type="submit"]').click();
    assert.ok(await page.locator('#ask-email-error').isVisible());
    await page.locator('#ask-email').fill('jonas@example.com');
    await page.locator('form[data-demo-form] button[type="submit"]').click();
    assert.ok(await page.locator('[data-success]').isVisible());
    assert.equal(await page.locator('form[data-demo-form]').isVisible(), false);
    assert.ok(page.url().includes('/kontaktai/'), 'the form navigated away');
    await done();

    const dealers = await open('/en/dealers/');
    await dealers.page.locator('form[data-demo-form] button[type="submit"]').click();
    assert.ok(await dealers.page.locator('#dealer-company-error').isVisible());
    await dealers.done();
  });

  await check('charts are drawn', async () => {
    const { page, done } = await open('/rezultatai/');
    await page.locator('canvas[data-chart]').first().scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const canvas = document.querySelector('canvas[data-chart]');
      const data = canvas?.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
      return !!data && data.some((value) => value !== 0);
    });
    await done();
  });

  await check('pages work with the keyboard: skip link, focus is visible', async () => {
    const { page, done } = await open('/');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), '#main');
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      assert.notEqual(outline, 'none', 'a focused control has no outline');
    }
    await done();
  });
} finally {
  await browser.close();
  await close();
}

for (const result of results) {
  console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${result.name}`);
  if (!result.ok) console.log(`     ${String(result.error?.message ?? result.error).split('\n').join('\n     ')}`);
}
const failed = results.filter((result) => !result.ok).length;
console.log(failed ? `\n${failed} of ${results.length} browser checks failed.` : `\nAll ${results.length} browser checks passed${only ? ` (only those matching ${only})` : ''}.`);
process.exit(failed || results.length === 0 ? 1 : 0);
