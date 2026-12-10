// Builds the placeholder PDFs in public/downloads/.
// Run: npm run downloads   (needs Playwright's Chromium: npx playwright install chromium)
//
// Nothing is typed in here: words come from src/i18n/ui.ts, numbers from
// src/data/example-data.ts, file names from src/data/downloads.ts, colours from
// src/styles/global.css and the fonts from the same packages the site uses.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { loadSrc } from './lib/load-src.mjs';

const require = createRequire(import.meta.url);
const OUT_DIR = 'public/downloads';

/** Text from the sources still goes through this before it lands in HTML. */
const esc = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/** The palette as CSS variables, read from the site's own stylesheet. */
async function paletteCss() {
  const css = await readFile('src/styles/global.css', 'utf8');
  const tokens = css.match(/--color-[a-z0-9-]+:\s*#[0-9a-f]{3,8};/gi) ?? [];
  if (tokens.length === 0) throw new Error('No colour tokens found in src/styles/global.css');
  return `:root { ${tokens.join(' ')} }`;
}

/** One @font-face per subset, with the font file inlined so the PDF embeds it. */
async function fontCss() {
  const faces = [
    { family: 'Fraunces', pkg: '@fontsource-variable/fraunces', file: 'fraunces', weight: '100 900' },
    { family: 'Funnel Sans', pkg: '@fontsource-variable/funnel-sans', file: 'funnel-sans', weight: '300 800' },
  ];
  const subsets = [
    { name: 'latin', range: 'U+0000-00FF, U+2010-2027, U+20AC, U+2212' },
    { name: 'latin-ext', range: 'U+0100-02FF, U+1E00-1EFF, U+2070-209F' },
  ];
  const rules = [];
  for (const face of faces) {
    const dir = join(require.resolve(`${face.pkg}/package.json`), '..', 'files');
    for (const subset of subsets) {
      const data = await readFile(join(dir, `${face.file}-${subset.name}-wght-normal.woff2`));
      rules.push(
        `@font-face { font-family: "${face.family}"; font-weight: ${face.weight}; unicode-range: ${subset.range};` +
          ` src: url(data:font/woff2;base64,${data.toString('base64')}) format("woff2"); }`,
      );
    }
  }
  return rules.join('\n');
}

const sheetCss = `
  @page { size: A4; margin: 18mm; }
  body { margin: 0; font: 12px/1.5 "Funnel Sans", sans-serif; color: var(--color-soil-950); }
  .bar { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 8px; border-bottom: 3px solid var(--color-field-700); }
  .brand { font: 700 22px "Fraunces", serif; }
  .brand span { color: var(--color-field-700); }
  .tag { padding: 4px 9px; border-radius: 99px; font-weight: 600; font-size: 11px; color: var(--color-wheat-700); background: var(--color-wheat-100); border: 1px dashed var(--color-wheat-600); }
  h1, h2 { font-family: "Fraunces", serif; font-weight: 600; line-height: 1.15; }
  h1 { font-size: 26px; margin: 22px 0 6px; }
  h2 { font-size: 17px; margin: 22px 0 6px; }
  p { margin: 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--color-line); }
  thead th { background: var(--color-paper-2); font-weight: 600; }
  tbody th { font-weight: 500; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .gain { font-weight: 600; color: var(--color-field-700); }
  .storage { margin-top: 16px; }
  .watermark { position: fixed; top: 45%; left: 0; right: 0; text-align: center; font-weight: 700; font-size: 58px; color: color-mix(in srgb, var(--color-wheat-500) 13%, transparent); transform: rotate(-24deg); }
  .foot { position: fixed; bottom: 0; font-size: 10px; color: var(--color-soil-600); }
  .box { margin-top: 60px; padding: 60px 30px; border: 2px dashed var(--color-wheat-500); border-radius: 12px; text-align: center; font-weight: 600; font-size: 18px; }
  .box p + p { margin-top: 1.2em; }
`;

const documents = await loadSrc(async (load) => {
  const { langs } = await load('/src/i18n/config.ts');
  const { ui } = await load('/src/i18n/ui.ts');
  const { composition, pricing, trials } = await load('/src/data/example-data.ts');
  const { downloadFiles } = await load('/src/data/downloads.ts');
  const { formatters, pctChange } = await load('/src/lib/format.ts');

  const css = [await paletteCss(), await fontCss(), sheetCss].join('\n');
  const shell = (lang, body) => `<!doctype html><html lang="${esc(lang)}"><meta charset="utf-8"><style>${css}</style>${body}</html>`;
  const header = (mark) => `<div class="bar"><div class="brand">Agro <span>MMM</span></div><div class="tag">${esc(mark)}</div></div>`;
  const cells = (tag, values) => values.map((v) => `<${tag}${v.num ? ' class="num"' : ''}>${esc(v.text)}</${tag}>`).join('');
  const text = (value) => ({ text: value });
  const num = (value) => ({ text: value, num: true });

  const sheet = (lang, title, body) => {
    const p = ui[lang].pdf;
    return shell(
      lang,
      `<div class="watermark">${esc(p.exampleMark)}</div>${header(p.exampleMark)}` +
        `<h1>${esc(title)}</h1><p>${esc(p.exampleNote)}</p>${body}<div class="foot">${esc(p.previewNote)}</div>`,
    );
  };

  const resultSheet = (lang) => {
    const c = ui[lang];
    const f = formatters(lang);
    const cols = c.results.cols;
    const head = cells('th', [text(cols.year), text(cols.crop), text(cols.district), text(cols.soil), num(cols.control), num(cols.treated), num(cols.diff)]);
    const rows = trials
      .map(
        (trial) =>
          `<tr><td>${esc(trial.year)}</td><th scope="row">${esc(c.crops[trial.crop].name)}</th>` +
          cells('td', [text(trial.district[lang]), text(trial.soil[lang]), num(f.fixed(trial.control, 1)), num(f.fixed(trial.treated, 1))]) +
          `<td class="num gain">${esc(f.signedPct(pctChange(trial.control, trial.treated)))}</td></tr>`,
      )
      .join('');
    return sheet(lang, c.pdf.resultSheet, `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`);
  };

  const technicalSheet = (lang) => {
    const c = ui[lang];
    const f = formatters(lang);
    const compositionRows = composition
      .map((row) => `<tr><th scope="row">${esc('key' in row ? c.pdf[row.key] : row.name)}</th><td class="num">${esc(row.value)}</td></tr>`)
      .join('');
    const doseHead = cells('th', [text(c.pdf.doseCols.product), num(c.pdf.doseCols.dose), num(c.pdf.doseCols.price)]);
    const doseRows = Object.entries(pricing)
      .map(
        ([crop, product]) =>
          `<tr><th scope="row">${esc(c.crops[crop].name)}</th>` +
          cells('td', [num(f.fixed(product.doseKgPerHa, 1)), num(f.num(product.pricePerKg))]) +
          '</tr>',
      )
      .join('');
    return sheet(
      lang,
      c.pdf.technicalSheet,
      `<h2>${esc(c.pdf.composition)}</h2><table><tbody>${compositionRows}</tbody></table>` +
        `<h2>${esc(c.pdf.doses)}</h2><table><thead><tr>${doseHead}</tr></thead><tbody>${doseRows}</tbody></table>` +
        `<p class="storage">${esc(c.pdf.storage)}</p>`,
    );
  };

  /** One file for every language: each line is said in all of them. */
  const certificate = () =>
    shell(
      langs[0],
      header(langs.map((lang) => ui[lang].example.tag).join(' / ')) +
        `<div class="box">${langs.map((lang) => `<p lang="${esc(lang)}">${esc(ui[lang].pdf.certificate)}</p>`).join('')}</div>` +
        `<div class="foot">${langs.map((lang) => esc(ui[lang].pdf.previewNote)).join(' ')}</div>`,
    );

  return [
    ...langs.flatMap((lang) => [
      { file: downloadFiles.resultSheet(lang), html: resultSheet(lang) },
      { file: downloadFiles.technicalSheet(lang), html: technicalSheet(lang) },
    ]),
    { file: downloadFiles.certificate(), html: certificate() },
  ];
});

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const { file, html } of documents) {
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: join(OUT_DIR, file), format: 'A4', printBackground: true });
    console.log('wrote', join(OUT_DIR, file));
  }
} finally {
  await browser.close();
}
