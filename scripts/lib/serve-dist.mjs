// Minimal static file server for dist/, used by the browser checks and the screenshot tool.
// Binds to 127.0.0.1 only and never serves a path outside the root.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const gzipAsync = promisify(gzip);

/** @type {Record<string, string>} */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = /^(text\/|application\/json|image\/svg)/;

/**
 * Resolve a URL path to a file inside `root`, or null when it escapes the root.
 * @param {string} root
 * @param {string} urlPath
 * @returns {string | null}
 */
export function resolveInRoot(root, urlPath) {
  const base = resolve(root);
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const file = resolve(base, `.${decoded.startsWith('/') ? '' : '/'}${decoded}`);
  return file === base || file.startsWith(base + sep) ? file : null;
}

/**
 * Serve `root` like GitHub Pages does: directories resolve to index.html, unknown paths get 404.html.
 * @param {string} [root]
 * @returns {Promise<{ origin: string, close: () => Promise<void> }>}
 */
export async function serveDist(root = 'dist') {
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    let file = resolveInRoot(root, pathname);
    let status = 200;
    try {
      if (!file) throw new Error('outside root');
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      await stat(file);
    } catch {
      file = join(resolve(root), '404.html');
      status = 404;
    }
    try {
      const body = await readFile(file);
      const type = TYPES[extname(file)] ?? 'application/octet-stream';
      // Text is gzipped when the browser accepts it, as on GitHub Pages, so speed measurements are realistic.
      const zip = COMPRESSIBLE.test(type) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
      res.writeHead(status, { 'content-type': type, ...(zip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}) });
      res.end(zip ? await gzipAsync(body) : body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise((done) => server.close(done)),
  };
}
