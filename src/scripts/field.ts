// Map calculation: draw a field on satellite imagery, then compare the farm budget with and without the supplement.
import type * as Leaflet from 'leaflet';

type LatLng = [number, number];

/** Geodesic polygon area in hectares (spherical excess approximation, same as Leaflet.draw). */
function areaHa(pts: LatLng[]) {
  if (pts.length < 3) return 0;
  const R = 6378137, d = Math.PI / 180;
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [la1, lo1] = pts[i], [la2, lo2] = pts[(i + 1) % pts.length];
    a += (lo2 - lo1) * d * (2 + Math.sin(la1 * d) + Math.sin(la2 * d));
  }
  return Math.abs((a * R * R) / 2) / 10000;
}

export async function initFieldCalc(root: HTMLElement) {
  const cfg = JSON.parse(root.dataset.field!);
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const out = (k: string) => root.querySelector<HTMLElement>(`[data-o="${k}"]`);
  const set = (k: string, v: string) => { const el = out(k); if (el) el.textContent = v; };
  const bar = (k: string, pct: number) => { const el = root.querySelector<HTMLElement>(`[data-bar="${k}"]`); if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`; };
  const eur = new Intl.NumberFormat(cfg.locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const eur2 = new Intl.NumberFormat(cfg.locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const n1 = new Intl.NumberFormat(cfg.locale, { maximumFractionDigits: 1 });
  const signed = (v: number) => (v > 0 ? '+' : '') + eur.format(v);

  const ha = $<HTMLInputElement>('#fc-ha');
  const yieldIn = $<HTMLInputElement>('#fc-yield');
  const priceIn = $<HTMLInputElement>('#fc-price');
  const gainIn = $<HTMLInputElement>('#fc-gain');
  const hint = $<HTMLElement>('[data-hint]');
  const btn = (a: string) => $<HTMLButtonElement>(`[data-act="${a}"]`);
  const crop = () => root.querySelector<HTMLInputElement>('input[name=crop]:checked')!.value;

  const applyCropDefaults = () => {
    const e = cfg.fieldEconomics[crop()];
    yieldIn.value = String(e.yieldT);
    priceIn.value = String(e.priceT);
  };

  function calc() {
    const id = crop();
    const e = cfg.fieldEconomics[id];
    const p = cfg.pricing[id];
    const area = Math.max(0, Number(ha.value.replace(',', '.')) || 0);
    const y = Math.max(0, Number(yieldIn.value.replace(',', '.')) || 0);
    const price = Math.max(0, Number(priceIn.value.replace(',', '.')) || 0);
    const gain = Number(gainIn.value) / 100;
    set('gain', `${gainIn.value} %`);

    const usualHa = Object.values(e.costs as Record<string, number>).reduce((s, v) => s + v, 0);
    const suppHa = p.doseKgPerHa * p.pricePerKg;
    for (const [k, v] of Object.entries(e.costs as Record<string, number>)) { set(`c_${k}`, eur.format(v)); set(`c_${k}_w`, eur.format(v)); }
    set('suppHa', eur.format(suppHa));
    set('totHa', eur.format(usualHa));
    set('totHaW', eur.format(usualHa + suppHa));

    const costWo = usualHa * area, costW = (usualHa + suppHa) * area;
    const revWo = y * price * area, revW = y * (1 + gain) * price * area;
    const extraT = y * gain * area, extraRev = revW - revWo, supp = suppHa * area;
    const surplus = extraRev - supp;
    const max = Math.max(costW, revW, 1);

    set('areaTitle', `${n1.format(area)} ha`);
    set('withoutCost', eur.format(costWo)); set('withCost', eur.format(costW));
    set('withoutRev', eur.format(revWo)); set('withRev', eur.format(revW));
    set('withoutProfit', eur.format(revWo - costWo)); set('withProfit', eur.format(revW - costW));
    bar('withoutCost', (costWo / max) * 100); bar('withCost', (costW / max) * 100);
    bar('withoutRev', (revWo / max) * 100); bar('withRev', (revW / max) * 100);
    set('extraT', `${n1.format(extraT)} t`);
    set('extraRev', eur.format(extraRev));
    set('suppTotal', eur.format(supp));
    set('roi', supp > 0 ? eur2.format(extraRev / supp) : '–');
    set('surplus', signed(surplus));
    set('surplusHa', area > 0 ? signed(surplus / area) : '–');
    $<HTMLAnchorElement>('[data-quote]').href = `${cfg.contact}?crop=${id}&ha=${Math.round(area * 10) / 10}#ask`;
  }

  root.querySelectorAll<HTMLInputElement>('input[name=crop]').forEach((r) => r.addEventListener('change', () => { applyCropDefaults(); calc(); recolour(); }));
  [ha, yieldIn, priceIn, gainIn].forEach((el) => el.addEventListener('input', calc));

  // ---- Map ----
  const L: typeof Leaflet = (await import('leaflet')).default;
  const map = L.map($<HTMLElement>('[data-map]'), { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
  }).addTo(map);

  let field: Leaflet.Polygon | null = null;
  let label: Leaflet.Tooltip | null = null;
  let drawing = false;
  let pts: LatLng[] = [];
  let preview: Leaflet.Polyline | null = null;
  let markers: Leaflet.CircleMarker[] = [];

  const colour = () => cfg.colors[crop()];
  const recolour = () => field?.setStyle({ color: '#f6ebcc', fillColor: colour() });

  const setField = (p: LatLng[], fit = true, name?: string) => {
    field?.remove();
    field = L.polygon(p, { color: '#f6ebcc', weight: 2.5, fillColor: colour(), fillOpacity: 0.35 }).addTo(map);
    if (name) field.bindTooltip(name, { permanent: true, direction: 'center', className: 'fc-label' });
    const a = areaHa(p);
    ha.value = String(Math.round(a * 10) / 10);
    set('mapArea', `${n1.format(a)} ha`);
    if (fit) map.fitBounds(field.getBounds(), { padding: [40, 40] });
    calc();
  };
  void label;

  const clearDraft = () => { preview?.remove(); preview = null; markers.forEach((m) => m.remove()); markers = []; pts = []; };
  const stopDrawing = () => {
    drawing = false; clearDraft();
    map.getContainer().style.cursor = '';
    map.doubleClickZoom.enable();
    btn('finish').hidden = true; btn('draw').hidden = false;
    hint.textContent = cfg.t.hintIdle;
  };
  const finish = () => {
    if (pts.length < 3) return;
    const p = pts.slice();
    stopDrawing();
    setField(p, false);
  };

  map.on('click', (e: Leaflet.LeafletMouseEvent) => {
    if (!drawing) return;
    pts.push([e.latlng.lat, e.latlng.lng]);
    const m = L.circleMarker(e.latlng, { radius: 6, color: '#22170f', weight: 2, fillColor: '#f6ebcc', fillOpacity: 1 }).addTo(map);
    if (markers.length === 0) m.on('click', (ev) => { L.DomEvent.stopPropagation(ev); finish(); });
    markers.push(m);
    preview?.remove();
    preview = L.polyline(pts, { color: '#f6ebcc', weight: 2, dashArray: '6 6' }).addTo(map);
    if (pts.length >= 3) set('mapArea', `${n1.format(areaHa(pts))} ha`);
  });

  btn('draw').addEventListener('click', () => {
    field?.remove(); field = null; clearDraft();
    drawing = true;
    map.getContainer().style.cursor = 'crosshair';
    map.doubleClickZoom.disable();
    btn('draw').hidden = true; btn('finish').hidden = false;
    hint.textContent = cfg.t.hintDrawing;
    set('mapArea', '–');
    btn('finish').focus();
  });
  btn('finish').addEventListener('click', finish);
  btn('clear').addEventListener('click', () => { stopDrawing(); field?.remove(); field = null; set('mapArea', '–'); });
  btn('example').addEventListener('click', () => { stopDrawing(); setField(cfg.exampleField, true, cfg.t.exampleFarm); });

  applyCropDefaults();
  const pre = new URLSearchParams(location.search);
  if (pre.get('crop')) { const r = root.querySelector<HTMLInputElement>(`input[name=crop][value="${pre.get('crop')}"]`); if (r) { r.checked = true; applyCropDefaults(); } }
  setField(cfg.exampleField, true, cfg.t.exampleFarm);
}
