// Map calculation: draw a field on satellite imagery, then compare the farm budget
// with and without the supplement. The maths lives in src/lib/field-economics.ts.
import type * as Leaflet from 'leaflet';
import { cropIds, type CropId } from '../data/crops';
import { exampleField, fieldEconomics, pricing } from '../data/example-data';
import { documentLang } from '../i18n/config';
import { fieldBudget, type FieldInput } from '../lib/field-economics';
import { budgetBars, budgetTexts, type FieldConfig, type FieldOut } from '../lib/field-view';
import { formatters, round } from '../lib/format';
import { polygonAreaHa, type LatLng } from '../lib/geo';
import { cropFromParam, quoteHref, readPrefill } from '../lib/params';
import { checkedValue, must, outputs, readConfig } from './dom';

/** Esri World Imagery: free satellite tiles, no key. Allowed in the CSP (img-src) in astro.config.ts. */
const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics';
const LEAFLET_CREDIT = '<a href="https://leafletjs.com" rel="noopener noreferrer">Leaflet</a>';
const MAX_ZOOM = 18;
const FIT_PADDING: [number, number] = [40, 40];
const MIN_CORNERS = 3;

/** A number field's value, or 0 when it is empty, negative or not a number. */
const positive = (input: HTMLInputElement): number => {
  const value = input.valueAsNumber;
  return Number.isFinite(value) && value > 0 ? value : 0;
};

export async function initFieldCalc(root: HTMLElement): Promise<void> {
  const config = readConfig<FieldConfig>(root, 'field');
  const f = formatters(documentLang());
  const write = outputs<FieldOut | 'mapArea'>(root);

  const form = must<HTMLFormElement>(root, 'form');
  const area = must<HTMLInputElement>(root, '#fc-ha');
  const yieldInput = must<HTMLInputElement>(root, '#fc-yield');
  const priceInput = must<HTMLInputElement>(root, '#fc-price');
  const gainInput = must<HTMLInputElement>(root, '#fc-gain');
  const hint = must<HTMLElement>(root, '[data-hint]');
  const quoteLink = must<HTMLAnchorElement>(root, '[data-quote]');
  const mapElement = must<HTMLElement>(root, '[data-map]');
  const button = (action: string) => must<HTMLButtonElement>(root, `[data-act="${action}"]`);
  const buttons = { draw: button('draw'), finish: button('finish'), clear: button('clear'), example: button('example') };
  const radios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="crop"]'));
  const bars = Array.from(root.querySelectorAll<SVGRectElement>('[data-bar]'));

  const selectedCrop = (): CropId => cropFromParam(checkedValue(radios)) ?? cropIds[0];
  const showMapArea = (hectares: number) => write({ mapArea: f.unit(hectares, config.unitHa) });

  /** Usual yield and price of the chosen crop go into the fields; the farmer can overwrite them. */
  const applyCropDefaults = () => {
    const economics = fieldEconomics[selectedCrop()];
    yieldInput.value = String(economics.yieldT);
    priceInput.value = String(economics.priceT);
    root.dataset.crop = selectedCrop();
  };

  function calc(): void {
    const crop = selectedCrop();
    const input: FieldInput = {
      areaHa: positive(area),
      yieldT: positive(yieldInput),
      priceT: positive(priceInput),
      gainPct: positive(gainInput),
      costs: fieldEconomics[crop].costs,
      pricing: pricing[crop],
    };
    const budget = fieldBudget(input);
    write(budgetTexts(budget, input, f, config));
    const shares: Record<string, number> = budgetBars(budget);
    bars.forEach((bar) => bar.setAttribute('width', `${shares[bar.dataset.bar ?? ''] ?? 0}%`));
    quoteLink.href = quoteHref(config.askHref, crop, input.areaHa);
  }

  radios.forEach((radio) => radio.addEventListener('change', () => { applyCropDefaults(); calc(); }));
  [area, yieldInput, priceInput, gainInput].forEach((input) => input.addEventListener('input', calc));
  form.addEventListener('submit', (event) => event.preventDefault());

  // Links from elsewhere may carry ?crop=…: whitelisted in src/lib/params.ts.
  const prefill = readPrefill(location.search);
  if (prefill.crop) radios.forEach((radio) => (radio.checked = radio.value === prefill.crop));
  applyCropDefaults();
  calc();

  // ---- Map ----
  const L: typeof Leaflet = (await import('leaflet')).default;
  const map = L.map(mapElement, { scrollWheelZoom: false, zoomControl: false });
  L.control.zoom({ zoomInTitle: config.zoomIn, zoomOutTitle: config.zoomOut }).addTo(map);
  map.attributionControl.setPrefix(LEAFLET_CREDIT);
  L.tileLayer(TILE_URL, { maxZoom: MAX_ZOOM, attribution: TILE_ATTRIBUTION }).addTo(map);

  let field: Leaflet.Polygon | null = null;
  let drawing = false;
  let corners: LatLng[] = [];
  let draftLine: Leaflet.Polyline | null = null;
  let cornerMarkers: Leaflet.CircleMarker[] = [];

  const removeField = () => {
    field?.remove();
    field = null;
  };

  const setField = (points: LatLng[], options: { fit: boolean; name?: string }) => {
    removeField();
    field = L.polygon(points, { className: 'field-shape' }).addTo(map);
    if (options.name) {
      // An element, not a string: Leaflet would parse a string as HTML.
      const label = document.createElement('span');
      label.textContent = options.name;
      field.bindTooltip(label, { permanent: true, direction: 'center', className: 'field-label' });
    }
    const hectares = polygonAreaHa(points);
    area.value = String(round(hectares, 1));
    showMapArea(hectares);
    if (options.fit) map.fitBounds(field.getBounds(), { padding: FIT_PADDING });
    calc();
  };

  const clearDraft = () => {
    draftLine?.remove();
    draftLine = null;
    cornerMarkers.forEach((marker) => marker.remove());
    cornerMarkers = [];
    corners = [];
  };

  const setDrawing = (on: boolean) => {
    drawing = on;
    mapElement.classList.toggle('is-drawing', on);
    if (on) map.doubleClickZoom.disable();
    else map.doubleClickZoom.enable();
    buttons.draw.hidden = on;
    buttons.finish.hidden = !on;
  };

  const stopDrawing = () => {
    clearDraft();
    setDrawing(false);
  };

  const finish = () => {
    if (corners.length < MIN_CORNERS) return;
    const points = corners.slice();
    stopDrawing();
    setField(points, { fit: false });
    hint.textContent = config.hintDrawn;
    buttons.draw.focus();
  };

  const showExample = () => {
    stopDrawing();
    setField(exampleField, { fit: true, name: config.exampleFarm });
    hint.textContent = config.hintIdle;
  };

  map.on('click', (event: Leaflet.LeafletMouseEvent) => {
    if (!drawing) return;
    corners.push([event.latlng.lat, event.latlng.lng]);
    const marker = L.circleMarker(event.latlng, { radius: 6, className: 'field-corner' }).addTo(map);
    // Clicking the first corner again closes the shape.
    if (cornerMarkers.length === 0) {
      marker.on('click', (click) => {
        L.DomEvent.stopPropagation(click);
        finish();
      });
    }
    cornerMarkers.push(marker);
    draftLine?.remove();
    draftLine = L.polyline(corners, { className: 'field-draft' }).addTo(map);
    showMapArea(polygonAreaHa(corners));
  });

  buttons.draw.addEventListener('click', () => {
    removeField();
    clearDraft();
    setDrawing(true);
    hint.textContent = config.hintDrawing;
    showMapArea(0);
    buttons.finish.focus();
  });
  buttons.finish.addEventListener('click', finish);
  buttons.clear.addEventListener('click', () => {
    stopDrawing();
    removeField();
    showMapArea(0);
    hint.textContent = config.hintEmpty;
  });
  buttons.example.addEventListener('click', showExample);

  showExample();
}
