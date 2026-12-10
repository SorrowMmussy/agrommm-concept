import { writeFile } from 'node:fs/promises';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import type { AstroIntegration } from 'astro';
import { host } from './src/data/host';
// The outside addresses the browser may contact, as CSP sources narrowed to their paths.
import { cspSources } from './src/data/outside';
import { headersFile } from './src/lib/host-headers';

/** On a host that reads a `_headers` file, the build writes one (src/data/host.ts says which host). */
const securityHeaders: AstroIntegration = {
  name: 'security-headers',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      if (host === 'headers-file') await writeFile(new URL('_headers', dir), headersFile());
    },
  },
};

export default defineConfig({
  site: 'https://agrommmdemo.denaskinderis.lt',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  security: {
    // Astro writes a <meta http-equiv="content-security-policy"> into every page and adds
    // a sha256 hash for each script and style it bundles (`script-src 'self' 'sha256-…'`).
    // The one hand-written inline script gets its hash in src/layouts/Layout.astro.
    // GitHub Pages cannot send headers, so `frame-ancestors` (header-only) is not available there;
    // on a host that can, src/data/host.ts switches on dist/_headers with it.
    csp: {
      directives: [
        "default-src 'self'",
        `img-src 'self' data: ${cspSources.img.join(' ')}`,
        `connect-src 'self' ${cspSources.connect.join(' ')}`,
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
        // Trusted Types: no string becomes HTML unless the one policy, "default", lets it through
        // (src/scripts/trusted-types.ts; only Leaflet's fixed strings pass). No string ever becomes a script.
        // Browsers without Trusted Types ignore these two lines.
        "require-trusted-types-for 'script'",
        'trusted-types default',
      ],
    },
  },
  integrations: [securityHeaders],
  vite: { plugins: [tailwindcss()] },
});
