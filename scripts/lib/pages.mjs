// Lists the HTML pages of a build as URL paths ("/", "/en/results/", ...).
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

/**
 * Every file under `dir` (or only directly in it), as paths relative to it.
 * @param {string} dir
 * @param {{ recursive?: boolean }} [options]
 */
export async function listFiles(dir, { recursive = true } = {}) {
  const entries = await readdir(dir, { recursive, withFileTypes: true });
  return entries.filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)));
}

/**
 * URL path of a built HTML file: "en/results/index.html" -> "/en/results/".
 * @param {string} file
 */
export function urlOf(file) {
  const path = file.split(sep).join('/');
  return '/' + path.replace(/index\.html$/, '');
}

/**
 * URL paths of every page in the build, sorted.
 * @param {string} [dist]
 */
export async function listPages(dist = 'dist') {
  const files = await listFiles(dist);
  return files.filter((f) => f.endsWith('.html')).map(urlOf).sort();
}
