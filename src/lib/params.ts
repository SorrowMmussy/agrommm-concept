/**
 * URL parameters the pages accept (`?crop=potato&ha=120`). Everything that
 * comes from a URL goes through here: a value is either on the whitelist or dropped.
 */
import { isCropId, type CropId } from '../data/crops';
import { round } from './format';
import { AREA_LIMITS } from './pricing';

const DECIMAL = /^\d{1,6}(?:[.,]\d{1,3})?$/;

/** Parse what a person typed into a number field: `12,5` and `12.5` both work. NaN when it is not a number. */
export function parseDecimal(text: string): number {
  const trimmed = text.trim();
  return DECIMAL.test(trimmed) ? Number(trimmed.replace(',', '.')) : Number.NaN;
}

/** A crop id from a URL parameter, or null when it is not one of ours. */
export const cropFromParam = (value: string | null | undefined): CropId | null => (isCropId(value) ? value : null);

/** An area in hectares from a URL parameter: a plain number within the limits, one decimal, or null. */
export function areaFromParam(
  value: string | null | undefined,
  limits: { min: number; max: number } = AREA_LIMITS,
): number | null {
  if (typeof value !== 'string') return null;
  const area = parseDecimal(value);
  return Number.isFinite(area) && area >= limits.min && area <= limits.max ? round(area, 1) : null;
}

export interface Prefill {
  crop: CropId | null;
  ha: number | null;
}

/** The whitelisted values of a query string. Unknown parameters are ignored. */
export function readPrefill(search: string): Prefill {
  const params = new URLSearchParams(search);
  return { crop: cropFromParam(params.get('crop')), ha: areaFromParam(params.get('ha')) };
}

/**
 * A link that carries the crop and the area, for `readPrefill` to read back:
 * the question form (`/contact/#ask`) or the calculator's own shareable address.
 */
export function quoteHref(askHref: string, crop: CropId, areaHa: number | null): string {
  const [path, hash = ''] = askHref.split('#');
  const params = new URLSearchParams({ crop });
  const area = areaHa === null ? null : areaFromParam(String(round(areaHa, 1)));
  if (area !== null) params.set('ha', String(area));
  return `${path}?${params}${hash ? `#${hash}` : ''}`;
}
