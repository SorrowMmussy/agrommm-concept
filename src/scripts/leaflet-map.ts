// The one place that starts a Leaflet map: the tile hosts the site may use, the credit line, the zoom buttons.
// Leaflet itself is fetched only when a map is made.
import type * as Leaflet from 'leaflet';
import { outsideUrls } from '../data/outside';
import { installHtmlPolicy } from './trusted-types';

export interface TileSource {
  url: string;
  /** Credit shown in the corner of the map. A constant of ours: Leaflet inserts it as HTML. */
  attribution: string;
  maxZoom: number;
}

/** The tile servers. Their addresses (and so `img-src` of the Content-Security-Policy) are in src/data/outside.ts. */
export const tileSources = {
  /** Esri World Imagery: satellite tiles, no key. Used where a farmer draws a field. */
  satellite: {
    url: outsideUrls.satelliteTiles,
    attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
  /**
   * OpenStreetMap standard tiles: no key, credit required, no uptime promise
   * (https://operations.osmfoundation.org/policies/tiles/). Used for the trial map.
   */
  streets: {
    url: outsideUrls.streetTiles,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
} as const satisfies Record<string, TileSource>;

const LEAFLET_CREDIT = '<a href="https://leafletjs.com" rel="noopener noreferrer">Leaflet</a>';
/** Faces of the zoom buttons: Leaflet's own, named here so the HTML policy knows them. */
const ZOOM_TEXT = { in: '<span aria-hidden="true">+</span>', out: '<span aria-hidden="true">&#x2212;</span>' } as const;
/** What Leaflet writes between the parts of the credit line. */
const CREDIT_SEPARATOR = ' <span aria-hidden="true">|</span> ';
/** HTML Leaflet writes on its own, always the same: an empty marker icon, its SVG support test, the popup close button. */
const LEAFLET_FIXED_HTML = ['', '<svg/>', '<span aria-hidden="true">&#215;</span>'] as const;

/**
 * Every HTML string a map on this site writes. The Trusted Types policy (src/scripts/trusted-types.ts)
 * lets exactly these through and refuses everything else. If a Leaflet update writes other HTML,
 * the browser checks (`npm run e2e`) fail on the refused string.
 */
export const mapHtml: ReadonlySet<string> = new Set([
  ...LEAFLET_FIXED_HTML,
  ZOOM_TEXT.in,
  ZOOM_TEXT.out,
  // The credit line before and after the tiles' own credit is added.
  LEAFLET_CREDIT,
  ...Object.values(tileSources).map((tiles) => `${LEAFLET_CREDIT}${CREDIT_SEPARATOR}${tiles.attribution}`),
]);

export interface MapSetup {
  tiles: TileSource;
  /** Names of the zoom buttons, in the language of the page. */
  zoomIn: string;
  zoomOut: string;
  options?: Leaflet.MapOptions;
}

/** A map in `element`. The page scrolls past it: the wheel zooms only after a click on the zoom buttons. */
export async function createMap(element: HTMLElement, setup: MapSetup): Promise<{ L: typeof Leaflet; map: Leaflet.Map }> {
  // Before Leaflet is loaded: it writes HTML from the moment it runs.
  installHtmlPolicy(mapHtml);
  const L: typeof Leaflet = (await import('leaflet')).default;
  // Leaflet's own credit control would first write its default credit; ours starts with our credit line.
  const map = L.map(element, { scrollWheelZoom: false, zoomControl: false, attributionControl: false, ...setup.options });
  L.control.zoom({ zoomInText: ZOOM_TEXT.in, zoomOutText: ZOOM_TEXT.out, zoomInTitle: setup.zoomIn, zoomOutTitle: setup.zoomOut }).addTo(map);
  L.control.attribution({ prefix: LEAFLET_CREDIT }).addTo(map);
  L.tileLayer(setup.tiles.url, { maxZoom: Math.min(setup.tiles.maxZoom, setup.options?.maxZoom ?? setup.tiles.maxZoom), attribution: setup.tiles.attribution }).addTo(map);
  return { L, map };
}
