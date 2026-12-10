// Builds the placeholder PDFs in public/downloads/ from src/data/example-data.ts.
// Run: npm run downloads   (needs Playwright + Chromium, already on the build VM)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { trials, pricing } from '../src/data/example-data.ts';

const names = {
  lt: { 'grand-mix': 'Grand Mix', potato: 'Bulvėms', maize: 'Kukurūzams', rapeseed: 'Rapsams', 'beans-peas': 'Pupoms ir žirniams', hemp: 'Kanapėms' },
  en: { 'grand-mix': 'Grand Mix', potato: 'Potato', maize: 'Maize', rapeseed: 'Rapeseed', 'beans-peas': 'Beans & Peas', hemp: 'Hemp' },
};
const T = {
  lt: {
    ex: 'PAVYZDINIAI DUOMENYS', sheet: 'Lauko bandymų suvestinė', tech: 'Techninis aprašas',
    exNote: 'Visi skaičiai šiame dokumente yra pavyzdiniai ir bus pakeisti tikrais bandymų duomenimis.',
    cols: ['Metai', 'Kultūra', 'Rajonas', 'Dirvožemis', 'Kontrolė, t/ha', 'Su papildu, t/ha', 'Skirtumas'],
    comp: 'Sudėtis (Grand Mix)', doses: 'Normos ir kainos', dcols: ['Produktas', 'Norma, kg/ha', 'Kaina, €/kg be PVM'],
    store: 'Laikymas: sausoje, vėsioje vietoje, uždarytoje pakuotėje. Nemaišyti su fungicidais tame pačiame bake.',
    preview: 'Koncepcinė peržiūra, paruošta Agro MMM. Ne oficialus dokumentas.',
  },
  en: {
    ex: 'EXAMPLE DATA', sheet: 'Field trial result sheet', tech: 'Technical sheet',
    exNote: 'Every figure in this document is example data and will be replaced with real trial data.',
    cols: ['Year', 'Crop', 'District', 'Soil', 'Control, t/ha', 'Treated, t/ha', 'Difference'],
    comp: 'Composition (Grand Mix)', doses: 'Doses and prices', dcols: ['Product', 'Dose, kg/ha', 'Price, €/kg excl. VAT'],
    store: 'Storage: cool, dry place, in the closed pack. Do not tank-mix with fungicides.',
    preview: 'Concept preview prepared for Agro MMM. Not an official document.',
  },
};
const composition = [
  ['Bacillus spp.', '> 1 × 10⁹ CFU/g'], ['Trichoderma harzianum', '> 1 × 10⁸ CFU/g'],
  ['Azospirillum, Pseudomonas, mycorrhiza', '+'], ['K₂O', '8–22 %'], ['Dry matter / Sausosios medžiagos', '> 92 %'], ['pH (1 %)', '8–10'],
];

const css = `
  @page { size: A4; margin: 18mm; }
  body { font-family: Georgia, serif; color: #22170f; }
  .bar { border-bottom: 3px solid #3b5d33; padding-bottom: 8px; display: flex; justify-content: space-between; align-items: baseline; }
  .brand { font-size: 22px; font-weight: 700; } .brand span { color: #3b5d33; }
  .tag { font: 700 11px sans-serif; color: #6b4c08; background: #f6ebcc; border: 1px dashed #b38a2a; padding: 4px 8px; border-radius: 99px; }
  h1 { font-size: 26px; margin: 22px 0 6px; } h2 { font-size: 17px; margin: 22px 0 6px; }
  p, td, th { font: 12px/1.5 sans-serif; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #ddd0bb; }
  th { background: #efe7d8; }
  .wm { position: fixed; top: 45%; left: 0; right: 0; text-align: center; font: 700 64px sans-serif; color: rgba(200,150,46,.13); transform: rotate(-24deg); }
  .foot { position: fixed; bottom: 0; font: 10px sans-serif; color: #6f5441; }`;
const page = (lang, title, body) => `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${css}</style>
  <div class="wm">${T[lang].ex}</div>
  <div class="bar"><div class="brand">Agro <span>MMM</span></div><div class="tag">${T[lang].ex}</div></div>
  <h1>${title}</h1><p>${T[lang].exNote}</p>${body}<div class="foot">${T[lang].preview}</div></html>`;

const pct = (a, b) => `+${Math.round(((b - a) / a) * 100)} %`;
const docs = [];
for (const lang of ['lt', 'en']) {
  const t = T[lang];
  const rows = trials.map((r) => `<tr><td>${r.year}</td><td>${names[lang][r.crop]}</td><td>${r.district[lang]}</td><td>${r.soil[lang]}</td><td>${r.control}</td><td>${r.treated}</td><td>${pct(r.control, r.treated)}</td></tr>`).join('');
  docs.push([`agrommm-result-sheet-${lang}.pdf`, page(lang, t.sheet, `<table><tr>${t.cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows}</table>`)]);
  const comp = composition.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  const dose = Object.entries(pricing).map(([id, p]) => `<tr><td>${names[lang][id]}</td><td>${p.doseKgPerHa}</td><td>${p.pricePerKg}</td></tr>`).join('');
  docs.push([`agrommm-technical-sheet-${lang}.pdf`, page(lang, t.tech, `<h2>${t.comp}</h2><table>${comp}</table><h2>${t.doses}</h2><table><tr>${t.dcols.map((c) => `<th>${c}</th>`).join('')}</tr>${dose}</table><p style="margin-top:16px">${t.store}</p>`)]);
}
docs.push(['agrommm-certificate-placeholder.pdf', `<!doctype html><meta charset="utf-8"><style>${css} .box{margin-top:60px;border:2px dashed #c8962e;padding:60px 30px;text-align:center;font:600 18px sans-serif;}</style>
  <div class="bar"><div class="brand">Agro <span>MMM</span></div><div class="tag">PAVYZDYS / EXAMPLE</div></div>
  <div class="box">Čia bus tikro registracijos liudijimo kopija.<br><br>A copy of the real registration certificate goes here.</div>
  <div class="foot">${T.lt.preview} ${T.en.preview}</div>`]);

const browser = await chromium.launch();
const pg = await browser.newPage();
for (const [file, html] of docs) {
  await pg.setContent(html);
  await pg.pdf({ path: `public/downloads/${file}`, format: 'A4', printBackground: true });
  console.log('wrote', file);
}
await browser.close();
