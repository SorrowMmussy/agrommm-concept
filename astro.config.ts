import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

/** Hosts the browser may contact besides this site. Keep in step with SECURITY.md. */
const ESRI_TILES = 'https://server.arcgisonline.com';
const OSM_TILES = 'https://tile.openstreetmap.org';
const OPEN_METEO = 'https://api.open-meteo.com';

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
        `img-src 'self' data: ${ESRI_TILES} ${OSM_TILES}`,
        `connect-src 'self' ${OPEN_METEO}`,
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
    },
  },
  vite: { plugins: [tailwindcss()] },
});
