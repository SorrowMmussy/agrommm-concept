// Gate check on the build (dist/) and on the repository sources. Fails when:
//  - the banned product name appears anywhere (built files or sources),
//  - a page lacks the noindex robots meta, a lang attribute, the preview banner or the CSP,
//  - a page that shows example data has no "Example" tag,
//  - robots.txt does not block all crawlers,
//  - a package that ships to visitors is missing from third-party-notices.txt,
//  - an internal link or anchor points at nothing,
//  - dist/_headers is missing on a host that reads it, or present on one that does not (src/data/host.ts).
// Run: npm run build && npm run check:dist
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { hasBannedName, idsOf, isSameSite, pageProblems, referencesOf, robotsBlocksAll } from './lib/html-checks.mjs';
import { loadSrc } from './lib/load-src.mjs';
import { listFiles, urlOf } from './lib/pages.mjs';

const DIST = 'dist';
/** Folders and files of the repository that are scanned for the banned name. */
const SOURCES = ['src', 'scripts', 'public', 'docs', 'tests', '.github'];
const TEXT_FILE = /\.(html|css|js|mjs|ts|astro|json|svg|txt|xml|md|yml|yaml|pdf)$|^[^.]+$/i;
/** Pages that show figures from src/data/example-data.ts and so must carry the "Example" tag. */
const EXAMPLE_PAGES = ['home', 'results', 'calculator', 'field', 'trial'];

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('No build found. Run "npm run build" first.');
  process.exit(1);
}

const { langs, allRoutes, site, host, headersFile } = await loadSrc(async (load) => {
  const config = await load('/src/i18n/config.ts');
  const routes = await load('/src/i18n/routes.ts');
  const astro = await load('/astro.config.ts');
  const hosting = await load('/src/data/host.ts');
  const headers = await load('/src/lib/host-headers.ts');
  return { langs: config.langs, allRoutes: routes.allRoutes(), site: astro.default.site, host: hosting.host, headersFile: headers.headersFile() };
});
const examplePaths = new Set(
  allRoutes.filter(({ route }) => route.page === 'crop' || EXAMPLE_PAGES.includes(route.page)).map(({ path }) => path),
);

const problems = [];
const report = (where, what) => problems.push(`${where}: ${what}`);

// 1. The banned name, in the build and in the sources.
const distFiles = await listFiles(DIST);
const rootFiles = (await listFiles('.', { recursive: false })).filter((file) => TEXT_FILE.test(file));
const sourceFiles = (
  await Promise.all(SOURCES.filter((dir) => existsSync(dir)).map(async (dir) => (await listFiles(dir)).map((file) => join(dir, file))))
).flat();
for (const file of [...distFiles.map((f) => join(DIST, f)), ...sourceFiles, ...rootFiles]) {
  if (!TEXT_FILE.test(file) || hasBannedName(file)) {
    if (hasBannedName(file)) report(file, 'the file name contains the banned product name');
    continue;
  }
  // latin1 keeps every byte, so PDFs (metadata, uncompressed parts) are scanned too.
  if (hasBannedName(await readFile(file, 'latin1'))) report(file, 'contains the banned product name');
}

// 2. Every page.
const htmlFiles = distFiles.filter((file) => file.endsWith('.html'));
const pages = new Map(await Promise.all(htmlFiles.map(async (file) => [urlOf(file), await readFile(join(DIST, file), 'utf8')])));
for (const [url, html] of pages) {
  for (const problem of pageProblems(html, { langs, siteOrigin: site, needsExampleTag: examplePaths.has(url) })) report(url, problem);
}
for (const path of allRoutes.map((r) => r.path)) if (!pages.has(path)) report(path, 'the route table has this page but the build does not');

// 3. robots.txt
const robots = join(DIST, 'robots.txt');
if (!existsSync(robots) || !robotsBlocksAll(await readFile(robots, 'utf8'))) report('/robots.txt', 'does not block all crawlers ("User-agent: *" + "Disallow: /")');

// 4. Internal links and anchors, including absolute links to the site itself (hreflang alternates).
const isFile = async (path) => (await stat(path).catch(() => null))?.isFile() ?? false;
const ids = new Map([...pages].map(([url, html]) => [url, idsOf(html)]));
for (const [url, html] of pages) {
  const { internal, external } = referencesOf(html);
  const ownAbsolute = external
    .filter((ref) => isSameSite(ref.url, site))
    .map((ref) => new URL(ref.url))
    .map((target) => ({ path: target.pathname, hash: target.hash.slice(1) }));
  for (const { path, hash } of [...internal, ...ownAbsolute]) {
    const target = path === '' ? url : path;
    if (!target.startsWith('/')) {
      report(url, `relative link "${target}" (use a path that starts with /)`);
      continue;
    }
    const file = join(DIST, decodeURIComponent(target), target.endsWith('/') ? 'index.html' : '');
    if (!(await isFile(file))) report(url, `broken link to ${target}`);
    else if (hash && ids.has(target) && !ids.get(target).has(hash)) report(url, `link to ${target}#${hash}, but that page has no id="${hash}"`);
  }
}

// 5. Licence notices: every package in `dependencies` ships to visitors and must be named in the notices file.
const NOTICES = 'third-party-notices.txt';
const notices = await readFile(join(DIST, NOTICES), 'utf8').catch(() => '');
const { dependencies = {} } = JSON.parse(await readFile('package.json', 'utf8'));
for (const name of Object.keys(dependencies)) {
  if (!notices.includes(`\n${name}\nLicence:`)) report(`/${NOTICES}`, `no licence text for ${name} (run "npm run notices")`);
}

// 6. Security headers: written for a host that reads them, and only then.
const HEADERS = join(DIST, '_headers');
if (host === 'headers-file') {
  if ((await readFile(HEADERS, 'utf8').catch(() => '')) !== headersFile) report('/_headers', 'missing or not what src/lib/host-headers.ts writes');
} else if (existsSync(HEADERS)) report('/_headers', `written although the host (${host}) does not read it`);

if (problems.length) {
  console.error(`check:dist failed, ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`check:dist passed: ${pages.size} pages, ${distFiles.length} built files and ${sourceFiles.length + rootFiles.length} source files scanned.`);
