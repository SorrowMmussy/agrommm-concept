// The one place that starts a Leaflet map: the tile hosts the site may use, the credit line, the zoom buttons.
// Leaflet itself is fetched only when a map is made.
import type * as Leaflet from 'leaflet';

export interface TileSource {
  url: string;
  /** Credit shown in the corner of the map. A constant of ours: Leaflet inserts it as HTML. */
  attribution: string;
  maxZoom: number;
}

/**
 * The tile hosts. Each one must also be in `img-src` of the Content-Security-Policy
 * (astro.config.ts) and in the table of outside hosts in SECURITY.md.
 */
export const tileSources = {
  /** Esri World Imagery: satellite tiles, no key. Used where a farmer draws a field. */
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
  /**
   * OpenStreetMap standard tiles: no key, credit required, no uptime promise
   * (https://operations.osmfoundation.org/policies/tiles/). Used for the trial map.
   */
  streets: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
} as const satisfies Record<string, TileSource>;

const LEAFLET_CREDIT = '<a href="https://leafletjs.com" rel="noopener noreferrer">Leaflet</a>';

export interface MapSetup {
  tiles: TileSource;
  /** Names of the zoom buttons, in the language of the page. */
  zoomIn: string;
  zoomOut: string;
  options?: Leaflet.MapOptions;
}

/** A map in `element`. The page scrolls past it: the wheel zooms only after a click on the zoom buttons. */
export async function createMap(element: HTMLElement, setup: MapSetup): Promise<{ L: typeof Leaflet; map: Leaflet.Map }> {
  const L: typeof Leaflet = (await import('leaflet')).default;
  const map = L.map(element, { scrollWheelZoom: false, zoomControl: false, ...setup.options });
  L.control.zoom({ zoomInTitle: setup.zoomIn, zoomOutTitle: setup.zoomOut }).addTo(map);
  map.attributionControl.setPrefix(LEAFLET_CREDIT);
  L.tileLayer(setup.tiles.url, { maxZoom: Math.min(setup.tiles.maxZoom, setup.options?.maxZoom ?? setup.tiles.maxZoom), attribution: setup.tiles.attribution }).addTo(map);
  return { L, map };
}
