import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
// The outside addresses the browser may contact, as CSP sources narrowed to their paths.
import { cspSources } from './src/data/outside';

export default defineConfig({
  site: 'https://agrommmdemo.denaskinderis.lt',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  security: {
    // Astro writes a <meta http-equiv="content-security-policy"> into every page and adds
    // a sha256 hash for each script and style it bundles (`script-src 'self' 'sha256-…'`).
    // The one hand-written inline script gets its hash in src/layouts/Layout.astro.
    // GitHub Pages cannot send headers, so `frame-ancestors` (header-only) is not available.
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
  vite: { plugins: [tailwindcss()] },
});
