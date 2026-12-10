// Browser checks on the built site (dist/): no CSP violations or script errors on any page,
// no sideways scroll on a phone, and every interactive feature still works.
// Run: npm run build && npm run e2e      (needs Chromium: npx playwright install chromium)
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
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

/** A fresh page that records script errors and CSP violations, with outside requests stubbed. */
async function open(path, viewport = DESKTOP) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  await context.route((url) => url.origin !== origin, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: BLANK_PNG }));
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

async function check(name, run) {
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

    await page.locator('[data-act="clear"]').click();
    assert.equal(await page.locator('.leaflet-container path.field-shape').count(), 0);
    await page.locator('[data-act="example"]').click();
    assert.equal(amount(await text(page, '[data-out="mapArea"]')), exampleArea);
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
    await page.locator('#ask-email').fill('jonas@ukis.lt');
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
console.log(failed ? `\n${failed} of ${results.length} browser checks failed.` : `\nAll ${results.length} browser checks passed.`);
process.exit(failed ? 1 : 0);
