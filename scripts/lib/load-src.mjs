// Lets a Node script import the site's TypeScript sources (copy, data, routes)
// through Vite, the same way the build resolves them.
import { createServer } from 'vite';

/**
 * Run `use` with a loader for source modules, then shut Vite down.
 * @template T
 * @param {(load: (path: string) => Promise<Record<string, any>>) => Promise<T>} use  `path` is root-relative: "/src/i18n/ui.ts"
 * @returns {Promise<T>}
 */
export async function loadSrc(use) {
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    return await use((path) => server.ssrLoadModule(path));
  } finally {
    await server.close();
  }
}
