/** Field trials: which ones a crop filter shows, and the figures drawn from them. */
import { cropIds, isCropId, type CropId } from '../data/crops';
import { pctChange } from './format';
import type { Bounds, LatLng } from './geo';

/** The part of a trial this module reads (see `Trial` in src/data/example-data.ts). */
export interface TrialLike {
  year: number;
  crop: CropId;
  control: number;
  treated: number;
  lat: number;
  lng: number;
}

/** The crop filter of the trial map and table: one crop, or all of them. */
export const ALL_CROPS = 'all';
export type CropFilter = CropId | typeof ALL_CROPS;

/** A filter value from a form control or a URL: a known crop, or "all" for anything else. */
export const cropFilterFrom = (value: unknown): CropFilter => (isCropId(value) ? value : ALL_CROPS);

export const matchesFilter = (trial: { crop: CropId }, filter: CropFilter): boolean =>
  filter === ALL_CROPS || trial.crop === filter;

/** Yield gain of the treated strip over the control strip, whole per cent. */
export const gainPct = (trial: { control: number; treated: number }): number => pctChange(trial.control, trial.treated);

/** How many trials each filter value shows. */
export function filterCounts(trials: readonly { crop: CropId }[]): Record<CropFilter, number> {
  const counts = Object.fromEntries([ALL_CROPS, ...cropIds].map((key) => [key, 0])) as Record<CropFilter, number>;
  counts[ALL_CROPS] = trials.length;
  for (const trial of trials) counts[trial.crop] += 1;
  return counts;
}

/** The newest trial of every crop, in the order of the crop list. Crops without a trial are left out. */
export function latestPerCrop<T extends { year: number; crop: CropId }>(trials: readonly T[]): T[] {
  return cropIds.flatMap((crop) => {
    const own = trials.filter((trial) => trial.crop === crop);
    return own.length > 0 ? [own.reduce((latest, trial) => (trial.year > latest.year ? trial : latest))] : [];
  });
}

/** The smallest box that holds every point, or null for an empty list. */
export function boundsOf(points: readonly { lat: number; lng: number }[]): Bounds | null {
  if (points.length === 0) return null;
  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const southWest: LatLng = [Math.min(...lats), Math.min(...lngs)];
  const northEast: LatLng = [Math.max(...lats), Math.max(...lngs)];
  return [southWest, northEast];
}
