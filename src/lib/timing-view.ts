/** Turns a forecast outlook into the texts "Is it time to apply?" shows. Used in the browser; no DOM. */
import type { Lang } from '../i18n/config';
import { nextGoodIndex, type ApplyRules, type DayOutlook, type Verdict } from './apply-timing';
import { dayLabel, sentenceCase } from './dates';
import { fill, type Formatters } from './format';

/** Why no forecast is shown. */
export const timingErrors = ['offline', 'service', 'data', 'geoDenied', 'geoOutside'] as const;
export type TimingError = (typeof timingErrors)[number];

/** Words and settings the script needs; the page passes them in `data-timing`. */
export interface TimingConfig {
  rules: ApplyRules;
  /** Ends of the soil thermometer, °C. */
  scale: { min: number; max: number };
  units: { celsius: string; mm: string };
  /** Label above today's figures. */
  today: string;
  /** Name shown for the visitor's own position. */
  myPlace: string;
  /** `{place}`, `{date}` */
  heading: string;
  /** `{min}`, `{max}` */
  range: string;
  /** Shown where a figure is missing. */
  noData: string;
  /** Stands in the place of today's temperature while there is no forecast: `– °C`. */
  noReading: string;
  verdicts: Record<Verdict, { title: string; reason: string }>;
  /** `{day}` */
  nextGood: string;
  /** `{days}` */
  noneGood: string;
  /** `{n}`, `{days}` */
  goodCount: string;
  /** `{time}` */
  updated: string;
  loading: string;
  errors: Record<TimingError, string>;
  /** `{place}`, `{days}`, `{min}`, `{max}`, `{rain}`, `{next}` */
  summary: string;
  chart: {
    soil: string;
    rain: string;
    /** `{limit}` */
    limit: string;
    /** `{limit}` */
    heavy: string;
    now: string;
    /** Tooltip rows: `{value}` */
    soilAt: string;
    rainOn: string;
  };
}

type Units = TimingConfig['units'];

/** A temperature with one decimal and its unit: `6,4 °C`. */
/** Values for copy that names the soil warmth range: `{from}–{to} °C` (the range is in src/data/apply-rules.ts). */
export const soilRangeValues = (range: { from: number; to: number }, f: Formatters): { from: string; to: string } => ({
  from: f.num(range.from),
  to: f.num(range.to),
});

export const tempText = (value: number | null, f: Formatters, config: Pick<TimingConfig, 'units' | 'noData'>): string =>
  value === null ? config.noData : `${f.fixed(value, 1)} ${config.units.celsius}`;

export const rainText = (value: number | null, f: Formatters, config: Pick<TimingConfig, 'units' | 'noData'>): string =>
  value === null ? config.noData : f.unit(value, config.units.mm, 1);

/** The lowest and highest of a pair as one phrase: `nuo 1,9 iki 3,0 °C`. The unit is written once. */
export function rangeText(min: number | null, max: number | null, f: Formatters, config: Pick<TimingConfig, 'units' | 'noData' | 'range'>): string {
  if (min === null || max === null) return config.noData;
  return `${fill(config.range, { min: f.fixed(min, 1), max: f.fixed(max, 1) })} ${config.units.celsius}`;
}

/** Why the day got its verdict, in one sentence with the day's own figures. */
export function reasonText(day: DayOutlook, f: Formatters, config: TimingConfig): string {
  const units: Units = config.units;
  return fill(config.verdicts[day.verdict].reason, {
    soil: tempText(day.soilMeanC, f, config),
    limit: f.unit(config.rules.minSoilTempC, units.celsius, 1),
    rain: rainText(day.rainMm, f, config),
    rainLimit: f.unit(config.rules.heavyRainMm, units.mm, 1),
  });
}

/**
 * What comes next: on a good day, how many good days the outlook holds;
 * otherwise the next good day, or that there is none.
 */
export function nextText(days: readonly DayOutlook[], todayIndex: number, lang: Lang, config: TimingConfig): string {
  const ahead = days.length - todayIndex;
  if (days[todayIndex]?.verdict === 'good') {
    const n = days.filter((day, i) => i >= todayIndex && day.verdict === 'good').length;
    return fill(config.goodCount, { n, days: ahead });
  }
  const next = nextGoodIndex(days, todayIndex + 1);
  if (next < 0) return fill(config.noneGood, { days: ahead });
  const label = dayLabel(days[next].date, lang);
  // A Lithuanian date ends in "d.": the sentence brings its own full stop.
  return fill(config.nextGood, { day: `${label.weekday}, ${label.dayMonth.replace(/\.$/, '')}` });
}

export interface TodayTexts {
  heading: string;
  soil: string;
  range: string;
  verdict: string;
  reason: string;
  next: string;
}

/** The texts of the big "today" panel. */
export function todayTexts(
  days: readonly DayOutlook[],
  todayIndex: number,
  placeName: string,
  lang: Lang,
  f: Formatters,
  config: TimingConfig,
): TodayTexts {
  const day = days[todayIndex];
  return {
    heading: fill(config.heading, { place: placeName, date: dayLabel(day.date, lang).dayMonth }),
    soil: tempText(day.soilMeanC, f, config),
    range: rangeText(day.soilMinC, day.soilMaxC, f, config),
    verdict: config.verdicts[day.verdict].title,
    reason: reasonText(day, f, config),
    next: nextText(days, todayIndex, lang, config),
  };
}

export interface DayTexts {
  /** `Pr`, `Mon` */
  weekdayShort: string;
  /** `Pirmadienis`, `Monday` */
  weekday: string;
  /** `gruodžio 10 d.` */
  date: string;
  /** Day of the month: `10` */
  dayNumber: string;
  soil: string;
  /** For the narrow week strip: `6,4°`, no unit letter. */
  soilShort: string;
  soilRange: string;
  rain: string;
  air: string;
  verdict: string;
}

/** The texts of one day in the week strip and the table. */
export function dayTexts(day: DayOutlook, lang: Lang, f: Formatters, config: TimingConfig): DayTexts {
  const label = dayLabel(day.date, lang);
  return {
    weekdayShort: sentenceCase(label.weekdayShort, lang),
    weekday: sentenceCase(label.weekday, lang),
    date: label.dayMonth,
    dayNumber: label.day,
    soil: tempText(day.soilMeanC, f, config),
    soilShort: day.soilMeanC === null ? '' : `${f.fixed(day.soilMeanC, 1)}°`,
    soilRange: rangeText(day.soilMinC, day.soilMaxC, f, config),
    rain: rainText(day.rainMm, f, config),
    air: rangeText(day.airMinC, day.airMaxC, f, config),
    verdict: config.verdicts[day.verdict].title,
  };
}

/** The whole outlook in one sentence, for screen readers: the chart's text alternative. */
export function summaryText(
  days: readonly DayOutlook[],
  todayIndex: number,
  placeName: string,
  lang: Lang,
  f: Formatters,
  config: TimingConfig,
): string {
  const lows = days.map((day) => day.soilMinC).filter((value): value is number => value !== null);
  const highs = days.map((day) => day.soilMaxC).filter((value): value is number => value !== null);
  const rain = days.reduce((total, day) => total + (day.rainMm ?? 0), 0);
  return fill(config.summary, {
    place: placeName,
    days: days.length,
    min: tempText(lows.length > 0 ? Math.min(...lows) : null, f, config),
    max: tempText(highs.length > 0 ? Math.max(...highs) : null, f, config),
    rain: rainText(rain, f, config),
    next: nextText(days, todayIndex, lang, config),
  });
}
