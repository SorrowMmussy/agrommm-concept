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

  /* Strip-trial guide: one page to print and take to the field. */
  .guide h1 { margin-top: 14px; }
  .guide h2 { margin-top: 12px; }
  /* The footer follows the text here: a fixed footer sat on the last line when the text ran long (English). */
  .guide .foot { position: static; margin-top: 8px; }
  .guide .lead { font-size: 13px; max-width: 60ch; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 26px; }
  .steps { margin: 8px 0 0; padding: 0; list-style: none; counter-reset: step; }
  .steps li { position: relative; padding-left: 30px; margin-top: 9px; counter-increment: step; }
  .steps li::before { content: counter(step); position: absolute; left: 0; top: 0; width: 21px; height: 21px; border-radius: 99px; background: var(--color-field-700); color: #fff; font: 600 12px/21px "Fraunces", serif; text-align: center; }
  .steps strong { display: block; font-weight: 600; }
  .rules { margin: 6px 0 0; padding-left: 16px; }
  .rules li { margin-top: 4px; }
  .diagram { margin-top: 20px; }
  .diagram svg { display: block; width: 100%; height: auto; font-family: "Funnel Sans", sans-serif; }
  .caption { margin-top: 6px; font-size: 10.5px; color: var(--color-soil-700); }
  .legend { display: flex; flex-wrap: wrap; gap: 3px 14px; margin: 6px 0 0; padding: 0; list-style: none; font-size: 10.5px; }
  .legend li { display: flex; align-items: center; gap: 5px; }
  .swatch { display: inline-block; width: 18px; height: 10px; border: 1px solid var(--color-soil-700); }
  .d-field { fill: var(--color-wheat-100); }
  .d-row { stroke: var(--color-wheat-200); }
  .d-treated { fill: var(--color-field-600); }
  .d-control { fill: #fff; }
  .d-hatch { stroke: var(--color-soil-200); stroke-width: 3; }
  .d-edge { fill: none; stroke: var(--color-soil-700); stroke-width: 1.5; }
  .d-on-treated { fill: #fff; }
  .d-on-control { fill: var(--color-soil-950); paint-order: stroke; stroke: #fff; stroke-width: 5px; stroke-linejoin: round; }
  .d-mark { fill: none; stroke: #fff; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
  .d-stake { stroke: var(--color-soil-950); stroke-width: 1.5; stroke-linecap: round; }
  .d-flag { fill: var(--color-wheat-500); stroke: var(--color-soil-950); stroke-linejoin: round; }
  .blanks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 22px; margin-top: 4px; }
  .blanks div { padding-top: 20px; border-bottom: 1px solid var(--color-soil-950); font-size: 10.5px; color: var(--color-soil-700); }
  .record td, .record th { height: 16px; border: 1px solid var(--color-line-strong); }
  .record thead th { background: var(--color-paper-2); }
  .formula { margin-top: 6px; font-size: 10.5px; color: var(--color-soil-700); }
`;

const documents = await loadSrc(async (load) => {
  const { langs } = await load('/src/i18n/config.ts');
  const { ui } = await load('/src/i18n/ui.ts');
  const { composition, pricing, trials } = await load('/src/data/example-data.ts');
  const { downloadFiles } = await load('/src/data/downloads.ts');
  const { formatters, pctChange } = await load('/src/lib/format.ts');
  const { stripDiagram } = await load('/src/lib/strip-diagram.ts');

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

  /** The field diagram of the trial page, drawn from the same geometry (src/lib/strip-diagram.ts). */
  const diagramSvg = (lang) => {
    const d = ui[lang].trial.diagram;
    const g = stripDiagram();
    const { field } = g;
    const flag = 9;
    const box = `x="${field.x}" width="${field.width}"`;
    const label = (strip) => `${d[strip.kind]}${strip.repeat ? ` (${d.repeat.toLowerCase()})` : ''}`;
    const strips = g.strips
      .map((strip) =>
        strip.kind === 'treated'
          ? `<rect ${box} y="${strip.y}" height="${strip.height}" class="d-treated"/>`
          : `<rect ${box} y="${strip.y}" height="${strip.height}" class="d-control"/><rect ${box} y="${strip.y}" height="${strip.height}" fill="url(#hatch)"/>`,
      )
      .join('');
    const labels = g.strips
      .map(
        (strip) =>
          `<text x="${field.x + 14}" y="${strip.y + strip.height / 2}" dy=".35em" font-size="14" font-weight="600" class="${strip.kind === 'treated' ? 'd-on-treated' : 'd-on-control'}">${esc(label(strip))}</text>`,
      )
      .join('');
    const stakes = g.stakes
      .map((stake) => {
        const out = stake.side === 'left' ? -1 : 1;
        return `<path d="M${stake.x} ${stake.y}h${out * (flag + 4)}" class="d-stake"/><path d="M${stake.x + out * 4} ${stake.y - flag}v${flag}h${out * flag}z" class="d-flag"/>`;
      })
      .join('');
    const m = g.widthMark;
    return (
      `<svg viewBox="0 0 ${g.width} ${g.height}" role="img" aria-label="${esc(d.alt)}">` +
      '<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" class="d-hatch"/></pattern>' +
      `<clipPath id="field"><rect ${box} y="${field.y}" height="${field.height}" rx="6"/></clipPath></defs>` +
      `<rect ${box} y="${field.y}" height="${field.height}" rx="6" class="d-field"/>` +
      `<g clip-path="url(#field)">${g.rows.map((y) => `<line x1="${field.x}" x2="${field.x + field.width}" y1="${y}" y2="${y}" class="d-row"/>`).join('')}${strips}</g>` +
      `<rect ${box} y="${field.y}" height="${field.height}" rx="6" class="d-edge"/>${labels}` +
      `<path d="M${m.x} ${m.y0}V${m.y1}M${m.x - 4} ${m.y0 + 5}l4-5 4 5M${m.x - 4} ${m.y1 - 5}l4 5 4-5" class="d-mark"/>` +
      `<text x="${m.x - 10}" y="${(m.y0 + m.y1) / 2}" dy=".35em" text-anchor="end" font-size="12" class="d-on-treated">${esc(d.width)}</text>` +
      `${stakes}</svg>`
    );
  };

  /** The strip-trial guide: instructions, not example data, so it carries the preview mark only. */
  const trialGuide = (lang) => {
    const c = ui[lang];
    const p = c.pdf;
    const g = c.trial;
    const list = (items) => `<ul class="rules">${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
    const steps = g.steps.map((step) => `<li><strong>${esc(step.title)}</strong>${esc(step.text)}</li>`).join('');
    const legend = [
      ['var(--color-field-600)', g.diagram.treated],
      ['#fff', g.diagram.control],
      ['var(--color-wheat-500)', g.diagram.stakes],
      ['var(--color-wheat-100)', g.diagram.rest],
    ]
      // The swatch colours are constants of this script, not copy.
      .map(([colour, label]) => `<li><span class="swatch" style="background:${colour}"></span>${esc(label)}</li>`)
      .join('');
    const recordHead = cells('th', [text(p.recordCols.strip), num(p.recordCols.area), num(p.recordCols.weight), num(p.recordCols.moisture), num(p.recordCols.yield)]);
    const stripName = (strip) => `${g.diagram[strip.kind]}${strip.repeat ? ` (${g.diagram.repeat.toLowerCase()})` : ''}`;
    const recordRows = stripDiagram()
      .strips.map((strip) => `<tr><th scope="row">${esc(stripName(strip))}</th><td></td><td></td><td></td><td></td></tr>`)
      .join('');
    return shell(
      lang,
      `<div class="guide">${header(p.previewMark)}<h1>${esc(p.trialGuide)}</h1><p class="lead">${esc(g.lead)}</p>` +
        `<div class="cols"><div><h2>${esc(g.stepsTitle)}</h2><ol class="steps">${steps}</ol></div>` +
        `<div class="diagram">${diagramSvg(lang)}<p class="caption">${esc(g.diagram.caption)}</p><ul class="legend">${legend}</ul></div></div>` +
        `<div class="cols"><div><h2>${esc(g.layoutTitle)}</h2>${list(g.layout)}</div><div><h2>${esc(g.measureTitle)}</h2>${list(g.measure)}</div></div>` +
        `<h2>${esc(p.recordTitle)}</h2><div class="blanks">${p.recordFields.map((field) => `<div>${esc(field)}</div>`).join('')}</div>` +
        `<table class="record"><thead><tr>${recordHead}</tr></thead><tbody>${recordRows}</tbody></table>` +
        `<p class="formula">${esc(p.recordFormula)}</p><div class="foot">${esc(p.previewNote)}</div></div>`,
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
      { file: downloadFiles.trialGuide(lang), html: trialGuide(lang) },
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
