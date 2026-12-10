/**
 * Every address outside this site that the pages may contact, and the Content-Security-Policy
 * sources built from them (astro.config.ts). The policy allows these paths and nothing else on
 * those hosts. Moving to a paid tile provider or forecast plan is a change of the URL here; the
 * policy follows. Keep in step with the table of outside hosts in SECURITY.md.
 */
export const outsideUrls = {
  /** Esri World Imagery: satellite tiles, no key. Leaflet fills in {z}/{y}/{x}. */
  satelliteTiles: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  /** OpenStreetMap standard tiles: no key, credit required, no uptime promise. */
  streetTiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  /** Open-Meteo forecast API (https://open-meteo.com/en/docs): no key. */
  forecast: 'https://api.open-meteo.com/v1/forecast',
} as const;

/**
 * The narrowest CSP source that allows a URL or URL template: everything up to the last "/"
 * before the first `{placeholder}` (a source ending in "/" allows the paths under it), or the
 * whole address without its query when there is no placeholder (that exact path only).
 */
export function cspSourceOf(template: string): string {
  const brace = template.indexOf('{');
  const fixed = brace === -1 ? template.split(/[?#]/)[0] : template.slice(0, template.lastIndexOf('/', brace) + 1);
  const url = new URL(fixed);
  if (url.protocol !== 'https:' || url.search || url.hash || url.username || /[\s;,']/.test(fixed)) {
    throw new Error(`Not usable as a CSP source: ${template}`);
  }
  return fixed;
}

/** Outside sources per CSP directive. */
export const cspSources = {
  img: [cspSourceOf(outsideUrls.satelliteTiles), cspSourceOf(outsideUrls.streetTiles)],
  connect: [cspSourceOf(outsideUrls.forecast)],
} as const;
