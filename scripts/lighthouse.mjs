// Lighthouse (mobile) on the key pages of the built site, with a pass mark per category.
// Not part of the gate: npx downloads Lighthouse on the first run.
// Run: npm run build && npm run lighthouse
//      CHROME_PATH=/path/to/chrome overrides the browser (default: Playwright's Chromium).
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { loadSrc } from './lib/load-src.mjs';
import { serveDist } from './lib/serve-dist.mjs';

const run = promisify(execFile);
const LIGHTHOUSE = 'lighthouse@12.8.2';
/** Lowest score that passes. SEO is left out: the site is noindex on purpose. */
const PASS_MARK = { performance: 90, accessibility: 100, 'best-practices': 95 };

const paths = await loadSrc(async (load) => {
  const { defaultLang } = await load('/src/i18n/config.ts');
  const { cropHref, href } = await load('/src/i18n/routes.ts');
  const { cropIds } = await load('/src/data/crops.ts');
  return [
    href('home', defaultLang), cropHref(cropIds[1], defaultLang), href('calculator', defaultLang), href('field', defaultLang),
    href('results', defaultLang), href('trial', defaultLang), href('timing', defaultLang),
  ];
});

const { origin, close } = await serveDist();
const out = await mkdtemp(join(tmpdir(), 'lighthouse-'));
const failures = [];
try {
  for (const [i, path] of paths.entries()) {
    const report = join(out, `${i}.json`);
    await run(
      'npx',
      ['-y', LIGHTHOUSE, origin + path, '--quiet', '--no-enable-error-reporting', '--chrome-flags=--headless=new --no-sandbox',
        `--only-categories=${Object.keys(PASS_MARK).join(',')}`, '--output=json', `--output-path=${report}`],
      { env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH ?? chromium.executablePath() }, maxBuffer: 64 * 1024 * 1024 },
    );
    const { categories } = JSON.parse(await readFile(report, 'utf8'));
    const scores = Object.keys(PASS_MARK).map((key) => {
      const score = Math.round(categories[key].score * 100);
      if (score < PASS_MARK[key]) failures.push(`${path}: ${key} ${score} is below ${PASS_MARK[key]}`);
      return `${key} ${score}`;
    });
    console.log(`${path.padEnd(22)} ${scores.join('   ')}`);
  }
} finally {
  await close();
  await rm(out, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`\n${failures.join('\n')}`);
  process.exit(1);
}
console.log('\nLighthouse pass marks met on every page.');
