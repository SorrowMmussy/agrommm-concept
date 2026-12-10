// Builds public/third-party-notices.txt: the licence text of every package whose
// code, fonts or icons reach visitors. The footer links to it.
// Run after adding or removing a dependency: npm run notices
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = 'public/third-party-notices.txt';
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
/**
 * Everything in `dependencies` ships to the browser. The icon set is a
 * devDependency (its SVG paths are copied into the HTML at build time), so it is added by name.
 */
const shipped = [...Object.keys(pkg.dependencies), '@lucide/astro'].sort();

const sections = [];
for (const name of shipped) {
  const dir = join('node_modules', name);
  const meta = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  const licenceFile = (await readdir(dir)).find((file) => /^licen[cs]e/i.test(file));
  if (!licenceFile) throw new Error(`${name}: no licence file in the package`);
  const home = meta.homepage ?? meta.repository?.url ?? '';
  const text = (await readFile(join(dir, licenceFile), 'utf8')).trim();
  sections.push(`${name}\nLicence: ${meta.license}${home ? `\n${home}` : ''}\n\n${text}`);
}

const rule = `\n\n${'-'.repeat(72)}\n\n`;
const intro =
  'Third-party notices\n\n' +
  'This website includes the open-source work listed below. Each part stays under its own licence.\n' +
  'Satellite imagery on the map page: Esri World Imagery (credit shown on the map).\n' +
  'Map of the trial sites: (c) OpenStreetMap contributors, Open Database License 1.0, https://www.openstreetmap.org/copyright\n' +
  'Weather forecast: Open-Meteo.com, CC BY 4.0, https://open-meteo.com';
await writeFile(OUT, `${intro}${rule}${sections.join(rule)}\n`);
console.log(`wrote ${OUT}: ${shipped.join(', ')}`);
