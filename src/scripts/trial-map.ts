// Trial map on the results page: one pin per example trial, and a crop filter that
// narrows both the map and the table. The table stays the full, accessible record;
// the filter works even when the map cannot load.
import type * as Leaflet from 'leaflet';
import { LITHUANIA_BOUNDS } from '../data/districts';
import { trials } from '../data/example-data';
import { fill } from '../lib/format';
import { cropFilterFrom, matchesFilter, ALL_CROPS, type CropFilter } from '../lib/trials';
import { checkedValue, must, prefersReducedMotion, readConfig } from './dom';
import { createMap, tileSources } from './leaflet-map';

/** Words the script needs; the page passes them in `data-trials`. */
export interface TrialMapConfig {
  /** `{n}`, `{total}` */
  count: string;
  closePopup: string;
  zoomIn: string;
  zoomOut: string;
}

/** A pin marks a district centre: zooming further in would only suggest a precision that is not there. */
const ZOOM = { min: 6, max: 10 } as const;
/**
 * How far the map may be dragged beyond the country, degrees. Wide enough that the map can
 * still move to show the whole popup of the northernmost pin on a phone; narrow enough to stay in the region.
 */
const DRAG_MARGIN = 6;
/** Popup text width, px: what fits the map on a narrow phone, and no wider than reads well. */
const POPUP_WIDTH = { min: 180, max: 280 } as const;
/** Space the popup needs around its text inside the map: its own padding plus the gap to the map's edge. */
const POPUP_CHROME = 72;
const PIN_SIZE = 44;
/** How close to the viewport the map must be before it is loaded. */
const NEAR_VIEWPORT = '100px';
const FILTER_PARAM = 'crop';

export function initTrialMap(root: HTMLElement): void {
  const config = readConfig<TrialMapConfig>(root, 'trials');
  const figure = must<HTMLElement>(root, '[data-map-figure]');
  const mapElement = must<HTMLElement>(root, '[data-map]');
  const status = must<HTMLElement>(root, '[data-count]');
  const radios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="trial-crop"]'));
  const rows = Array.from(root.querySelectorAll<HTMLTableRowElement>('tr[data-trial]'));
  const templates = Array.from(root.querySelectorAll<HTMLTemplateElement>('template[data-trial-popup]'));
  const showButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-show]'));

  let map: Leaflet.Map | null = null;
  let markers: Leaflet.Marker[] = [];

  const selected = (): CropFilter => cropFilterFrom(checkedValue(radios));

  function applyFilter(): void {
    const filter = selected();
    let shown = 0;
    trials.forEach((trial, i) => {
      const visible = matchesFilter(trial, filter);
      if (visible) shown += 1;
      const row = rows[i];
      if (row) row.hidden = !visible;
      const marker = markers[i];
      if (marker && map) {
        if (visible) marker.addTo(map);
        else marker.remove();
      }
    });
    status.textContent = fill(config.count, { n: shown, total: trials.length });
  }

  // A link may carry ?crop=…: a known crop or nothing (src/lib/trials.ts).
  const fromUrl = cropFilterFrom(new URLSearchParams(location.search).get(FILTER_PARAM));
  radios.forEach((radio) => (radio.checked = radio.value === fromUrl));
  radios.forEach((radio) =>
    radio.addEventListener('change', () => {
      applyFilter();
      const filter = selected();
      history.replaceState(null, '', filter === ALL_CROPS ? location.pathname : `${location.pathname}?${new URLSearchParams({ [FILTER_PARAM]: filter })}`);
    }),
  );
  applyFilter();

  // ---- Map ----
  /** Leaflet, the pins and the tiles. Made once; if the map code cannot load, the filter and the table carry on without it. */
  async function buildMap(): Promise<void> {
    const [[south, west], [north, east]] = LITHUANIA_BOUNDS;
    let created: Awaited<ReturnType<typeof createMap>>;
    try {
      created = await createMap(mapElement, {
        tiles: tileSources.streets,
        zoomIn: config.zoomIn,
        zoomOut: config.zoomOut,
        options: {
          minZoom: ZOOM.min,
          maxZoom: ZOOM.max,
          maxBounds: [[south - DRAG_MARGIN, west - DRAG_MARGIN], [north + DRAG_MARGIN, east + DRAG_MARGIN]],
        },
      });
    } catch {
      figure.hidden = true;
      showButtons.forEach((button) => (button.hidden = true));
      return;
    }
    const { L } = created;
    map = created.map;
    map.fitBounds([[south, west], [north, east]]);

    markers = trials.map((trial, i) => {
      const template = templates[i];
      const label = template?.dataset.label ?? '';
      const marker = L.marker([trial.lat, trial.lng], {
        icon: L.divIcon({ className: 'trial-pin', iconSize: [PIN_SIZE, PIN_SIZE], iconAnchor: [PIN_SIZE / 2, PIN_SIZE / 2], popupAnchor: [0, -PIN_SIZE / 4] }),
        keyboard: true,
        title: label,
      });
      // Leaflet makes a new element each time a marker is put on the map: name and colour it every time.
      marker.on('add', () => {
        const pin = marker.getElement();
        if (!pin) return;
        pin.dataset.crop = trial.crop;
        pin.setAttribute('aria-label', label);
        pin.setAttribute('aria-haspopup', 'dialog');
      });

      if (template) {
        // The popup is the page's own markup, cloned from a <template>: nothing is built from strings.
        const content = document.createElement('div');
        content.tabIndex = -1;
        content.setAttribute('role', 'dialog');
        content.setAttribute('aria-label', label);
        content.append(template.content.cloneNode(true));
        const width = Math.max(POPUP_WIDTH.min, Math.min(POPUP_WIDTH.max, mapElement.clientWidth - POPUP_CHROME));
        marker.bindPopup(content, { className: 'trial-popup', minWidth: Math.min(220, width), maxWidth: width, autoPanPadding: [12, 12] });
        marker.on('popupopen', (event: Leaflet.PopupEvent) => {
          marker.getElement()?.classList.add('is-open');
          const close = event.popup.getElement()?.querySelector<HTMLElement>('.leaflet-popup-close-button');
          if (close) {
            close.setAttribute('aria-label', config.closePopup);
            close.title = config.closePopup;
          }
          content.focus({ preventScroll: true });
        });
        marker.on('popupclose', (event: Leaflet.PopupEvent) => {
          const pin = marker.getElement();
          pin?.classList.remove('is-open');
          // Focus goes back to the pin it came from, unless the visitor has already moved on.
          const popup = event.popup.getElement();
          if (pin && (document.activeElement === document.body || popup?.contains(document.activeElement))) pin.focus({ preventScroll: true });
        });
      }
      return marker;
    });
    applyFilter();

    // Leaflet closes a popup on Escape only while the map itself has focus; here focus is on a pin or in the popup.
    mapElement.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') map?.closePopup();
    });
  }

  let started: Promise<void> | null = null;
  const startMap = (): Promise<void> => (started ??= buildMap());

  // The map starts when it comes near the viewport: a visitor who never scrolls to it downloads no map code and no tiles.
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    void startMap();
  }, { rootMargin: NEAR_VIEWPORT }).observe(mapElement);

  showButtons.forEach((button) => {
    button.addEventListener('click', async () => {
      await startMap();
      const marker = markers[Number(button.dataset.show)];
      if (!marker || !map) return;
      mapElement.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      marker.openPopup();
    });
  });
}
