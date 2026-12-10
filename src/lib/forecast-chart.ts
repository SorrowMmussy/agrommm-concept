/**
 * Geometry of the forecast chart: soil temperature by the hour above rain by
 * the day, on one time axis. Two panels, because one plot with two value
 * scales would invent a relation between them. No DOM: src/scripts/forecast-chart.ts draws the result.
 */
import type { ApplyRules, DayOutlook, ForecastHour } from './apply-timing';
import { round } from './format';

export type Scale = (value: number) => number;

/** Maps a value from `domain` onto `range`, straight line. An empty domain maps everything to the start of the range. */
export const linearScale = (domain: readonly [number, number], range: readonly [number, number]): Scale => {
  const span = domain[1] - domain[0];
  return (value) => (span === 0 ? range[0] : range[0] + ((value - domain[0]) / span) * (range[1] - range[0]));
};

/** A round step (1, 2 or 5 times a power of ten) that splits `span` into about `target` parts. */
export function niceStep(span: number, target: number): number {
  if (!(span > 0) || !(target > 0)) return 1;
  const raw = span / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit >= 7.5 ? 10 : unit >= 3.5 ? 5 : unit >= 1.5 ? 2 : 1) * power;
}

/** Round tick values that cover `min` to `max`: the first is at or below `min`, the last at or above `max`. */
export function ticksFor(min: number, max: number, target = 4): number[] {
  const step = niceStep(max - min, target);
  const first = Math.floor(min / step);
  const last = Math.max(Math.ceil(max / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, i) => round((first + i) * step, 6));
}

/** An SVG path through the points; a `null` point breaks the line (no reading). */
export function linePath(points: readonly (readonly [number, number] | null)[]): string {
  let path = '';
  let pen = false;
  for (const point of points) {
    if (!point) {
      pen = false;
      continue;
    }
    path += `${pen ? 'L' : 'M'}${round(point[0], 1)} ${round(point[1], 1)}`;
    pen = true;
  }
  return path;
}

/** Sizes of the drawing, px. The width follows the page; everything else is fixed. */
export const CHART = {
  left: 34,
  right: 12,
  /** Room for a panel's caption above its plot. */
  caption: 24,
  tempHeight: 170,
  gap: 18,
  rainHeight: 64,
  /** Room for the weekday and the date under the plots. */
  axis: 40,
  /** A rain bar is never wider than this. */
  barMax: 24,
  /** Narrowest drawing that still reads. */
  minWidth: 260,
  /** Below this width the notes on the two limit lines shrink to the bare figure. */
  shortNotesBelow: 520,
  /** Ends of the soil scale when there is no reading at all, °C. */
  emptyTempDomain: [0, 16],
} as const;

export interface Tick {
  value: number;
  y: number;
}

export interface ChartModel {
  width: number;
  height: number;
  /** Left and right edge of both plots. */
  left: number;
  right: number;
  /** One per day: its band on the time axis. */
  days: { date: string; x0: number; x1: number; mid: number }[];
  temp: {
    top: number;
    bottom: number;
    ticks: Tick[];
    /** The "warm enough" line. */
    threshold: Tick;
    path: string;
  };
  rain: {
    top: number;
    bottom: number;
    ticks: Tick[];
    /** The "heavy rain" line. */
    threshold: Tick;
    bars: { day: number; x: number; y: number; width: number; height: number; value: number }[];
  };
  /** One per hour, for the pointer: where it is and which day it belongs to. `y` is null without a reading. */
  hours: { time: string; day: number; x: number; y: number | null; soilC: number | null }[];
}

const present = (value: number | null): value is number => value !== null;

/** Hour of the day of a `YYYY-MM-DDTHH:MM` stamp, 0 to 23. */
const hourOfDay = (time: string): number => Number(time.slice(11, 13)) || 0;

/** Everything the chart draws, in pixels, for a given width. */
export function chartModel(
  hours: readonly ForecastHour[],
  days: readonly DayOutlook[],
  rules: ApplyRules,
  width: number,
): ChartModel {
  const w = Math.max(CHART.minWidth, Number.isFinite(width) ? Math.round(width) : 0);
  const left = CHART.left;
  const right = w - CHART.right;
  const band = (right - left) / Math.max(1, days.length);

  const tempTop = CHART.caption;
  const tempBottom = tempTop + CHART.tempHeight;
  const rainTop = tempBottom + CHART.gap + CHART.caption;
  const rainBottom = rainTop + CHART.rainHeight;

  const soil = hours.map((hour) => hour.soilC).filter(present);
  const tempValues = soil.length > 0 ? [...soil, rules.minSoilTempC] : [...CHART.emptyTempDomain];
  const tempTicks = ticksFor(Math.min(...tempValues), Math.max(...tempValues), 4);
  const tempY = linearScale([tempTicks[0], tempTicks[tempTicks.length - 1]], [tempBottom, tempTop]);

  const rainMax = Math.max(rules.heavyRainMm, ...days.map((day) => day.rainMm ?? 0));
  const rainTicks = ticksFor(0, rainMax, 2);
  const rainY = linearScale([0, rainTicks[rainTicks.length - 1]], [rainBottom, rainTop]);

  const dayBands = days.map((day, i) => ({ date: day.date, x0: left + i * band, x1: left + (i + 1) * band, mid: left + (i + 0.5) * band }));
  const dayOf = new Map(days.map((day, i) => [day.date, i]));

  const points = hours.flatMap((hour) => {
    const day = dayOf.get(hour.time.slice(0, 10));
    if (day === undefined) return [];
    const x = dayBands[day].x0 + (hourOfDay(hour.time) / 24) * band;
    return [{ time: hour.time, day, x: round(x, 1), y: hour.soilC === null ? null : round(tempY(hour.soilC), 1), soilC: hour.soilC }];
  });

  const barWidth = Math.min(CHART.barMax, band * 0.5);
  return {
    width: w,
    height: rainBottom + CHART.axis,
    left,
    right,
    days: dayBands,
    temp: {
      top: tempTop,
      bottom: tempBottom,
      ticks: tempTicks.map((value) => ({ value, y: round(tempY(value), 1) })),
      threshold: { value: rules.minSoilTempC, y: round(tempY(rules.minSoilTempC), 1) },
      path: linePath(points.map((point) => (point.y === null ? null : [point.x, point.y]))),
    },
    rain: {
      top: rainTop,
      bottom: rainBottom,
      ticks: rainTicks.map((value) => ({ value, y: round(rainY(value), 1) })),
      threshold: { value: rules.heavyRainMm, y: round(rainY(rules.heavyRainMm), 1) },
      bars: days.flatMap((day, i) => {
        const value = day.rainMm ?? 0;
        if (!(value > 0)) return [];
        const y = rainY(value);
        return [{ day: i, x: round(dayBands[i].mid - barWidth / 2, 1), y: round(y, 1), width: round(barWidth, 1), height: round(rainBottom - y, 1), value }];
      }),
    },
    hours: points,
  };
}

/** Index of the hour whose position is closest to `x`, or -1 for an empty list. */
export function nearestHour(hours: readonly { x: number }[], x: number): number {
  let best = -1;
  hours.forEach((hour, i) => {
    if (best < 0 || Math.abs(hour.x - x) < Math.abs(hours[best].x - x)) best = i;
  });
  return best;
}

/** Where a value sits on a scale drawn from `min` to `max`, as a share from 0 to 100. Values beyond the ends stay at the end. */
export const scaleShare = (value: number, min: number, max: number): number =>
  max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
