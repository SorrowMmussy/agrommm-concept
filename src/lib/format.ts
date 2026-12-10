/**
 * Number, currency and per-cent formatting, shared by the pages (at build time)
 * and the calculators (in the browser), so a figure looks the same everywhere.
 */
import { localeOf, type Lang } from '../i18n/config';

const MINUS = '−';
const NBSP = ' ';

export interface Formatters {
  /** Plain number with up to `maxDigits` decimals: `1 234,5`. */
  num(value: number, maxDigits?: number): string;
  /** Plain number with exactly `digits` decimals: `6,0`. */
  fixed(value: number, digits: number): string;
  /** Plain number with a plus sign on gains: `+0,9`, `−0,4`, `0`. */
  signed(value: number, maxDigits?: number): string;
  /** Whole euros: `1 234 €`. */
  eur(value: number): string;
  /** Euros and cents: `1,25 €`. */
  eurCents(value: number): string;
  /** Whole euros with a plus sign on gains: `+1 234 €`. */
  signedEur(value: number): string;
  /** Per cent from a whole number: `18 %`. */
  pct(value: number): string;
  /** Per cent with its sign: `+18 %`, `−22 %`. */
  signedPct(value: number): string;
  /** A number and its unit, kept on one line: `12,5 ha`. */
  unit(value: number, unit: string, maxDigits?: number): string;
}

/** A formatted zero that kept a minus sign: `−0`, `−0,0`. */
const NEGATIVE_ZERO = /^−(0(?:[.,]0+)?)$/;

/** Use the real minus sign whatever the locale gives. */
const typographic = (text: string): string => text.replace(/-/g, MINUS);

/** Not-a-number and infinities render as zero, never as "NaN". */
const safe = (value: number): number => (Number.isFinite(value) ? value : 0);

/**
 * Zero for a value that shows as zero at `digits` decimals (−0, −0.3 € in whole euros), so
 * Intl does not print it as "−0 €" or "−0 %". Larger values pass unchanged: Intl rounds them.
 */
const unsignedZero = (value: number, digits: number): number => (Math.abs(value) < 0.5 / 10 ** digits ? 0 : value);

function build(lang: Lang): Formatters {
  const locale = localeOf(lang);
  const cache = new Map<string, Intl.NumberFormat>();
  const nf = (key: string, options: Intl.NumberFormatOptions): Intl.NumberFormat => {
    let format = cache.get(key);
    if (!format) cache.set(key, (format = new Intl.NumberFormat(locale, options)));
    return format;
  };
  // A small negative number rounds to "−0,0": zero has no sign.
  const number = (value: number, min: number, max: number) =>
    typographic(nf(`n${min}-${max}`, { minimumFractionDigits: min, maximumFractionDigits: max }).format(safe(value))).replace(
      NEGATIVE_ZERO,
      '$1',
    );
  const euro: Intl.NumberFormatOptions = { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 };
  const percent: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 0 };

  return {
    num: (value, maxDigits = 1) => number(value, 0, maxDigits),
    fixed: (value, digits) => number(value, digits, digits),
    signed: (value, maxDigits = 1) =>
      typographic(nf(`s${maxDigits}`, { maximumFractionDigits: maxDigits, signDisplay: 'exceptZero' }).format(safe(value))),
    eur: (value) => typographic(nf('eur', euro).format(unsignedZero(safe(value), 0))),
    eurCents: (value) =>
      typographic(nf('eur2', { ...euro, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(unsignedZero(safe(value), 2))),
    signedEur: (value) => typographic(nf('eur+', { ...euro, signDisplay: 'exceptZero' }).format(safe(value))),
    pct: (value) => typographic(nf('pct', percent).format(unsignedZero(safe(value), 0) / 100)),
    signedPct: (value) => typographic(nf('pct+', { ...percent, signDisplay: 'exceptZero' }).format(safe(value) / 100)),
    unit: (value, unit, maxDigits = 1) => `${number(value, 0, maxDigits)}${NBSP}${unit}`,
  };
}

const byLang = new Map<Lang, Formatters>();

/** Formatters for a language (built once per language). */
export function formatters(lang: Lang): Formatters {
  let f = byLang.get(lang);
  if (!f) byLang.set(lang, (f = build(lang)));
  return f;
}

/** Fill `{name}` placeholders in a copy string: `fill('from {min} ha', { min: '100' })`. */
export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (Object.hasOwn(values, key) ? String(values[key]) : match));

/** Per-cent change from `from` to `to`, rounded to a whole number. */
export const pctChange = (from: number, to: number): number => (from === 0 ? 0 : Math.round(((to - from) / from) * 100));

/**
 * Round to `digits` decimals without binary float noise: `round(0.1 * 3, 1) === 0.3`.
 * Halves round away from zero on both sides (1,25 → 1,3 and −1,25 → −1,3), so a minus sign
 * never changes how a number rounds. Zero comes back without a sign.
 */
export const round = (value: number, digits = 0): number => {
  const factor = 10 ** digits;
  const rounded = (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * factor)) / factor;
  return Number.isFinite(rounded) && rounded !== 0 ? rounded : 0;
};
