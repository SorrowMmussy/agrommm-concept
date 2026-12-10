/** Calendar dates as words, in the language of the page. Used at build time and in the browser. */
import { localeOf, type Lang } from '../i18n/config';

export interface DayLabel {
  /** `pirmadienis`, `Monday` */
  weekday: string;
  /** `pr`, `Mon` */
  weekdayShort: string;
  /** `gruodžio 10 d.`, `10 December` */
  dayMonth: string;
  /** Day of the month: `10` */
  day: string;
}

const formats = new Map<string, Intl.DateTimeFormat>();
function formatOf(lang: Lang, name: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${lang}:${name}`;
  let format = formats.get(key);
  // A calendar date has no time zone: it is read at noon UTC and written in UTC, so it never slips a day.
  if (!format) formats.set(key, (format = new Intl.DateTimeFormat(localeOf(lang), { ...options, timeZone: 'UTC' })));
  return format;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Words for a date written `YYYY-MM-DD`. Anything else comes back unchanged in every field. */
export function dayLabel(date: string, lang: Lang): DayLabel {
  const at = DATE.test(date) ? new Date(`${date}T12:00:00Z`) : new Date(Number.NaN);
  if (Number.isNaN(at.getTime())) return { weekday: date, weekdayShort: date, dayMonth: date, day: date };
  return {
    weekday: formatOf(lang, 'weekday', { weekday: 'long' }).format(at),
    weekdayShort: formatOf(lang, 'short', { weekday: 'short' }).format(at),
    dayMonth: formatOf(lang, 'dayMonth', { day: 'numeric', month: 'long' }).format(at),
    day: String(at.getUTCDate()),
  };
}

/** The twelve month names of a language, January first: for a "which month" choice. */
export const monthNames = (lang: Lang): string[] =>
  Array.from({ length: 12 }, (_, month) => formatOf(lang, 'month', { month: 'long' }).format(new Date(Date.UTC(2026, month, 15))));

/** A date as a person writes it on a form: `2026-12-10` in Lithuanian, `10/12/2026` in British English. */
export const shortDate = (at: Date, lang: Lang, timeZone?: string): string =>
  new Intl.DateTimeFormat(localeOf(lang), { dateStyle: 'short', timeZone }).format(at);

/** Clock time of a moment in a time zone: `14:05`. */
export const clockTime = (at: Date, lang: Lang, timeZone: string): string =>
  new Intl.DateTimeFormat(localeOf(lang), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(at);

/** First letter in upper case, by the rules of the language: for a word that starts a line. */
export const sentenceCase = (text: string, lang: Lang): string =>
  text.charAt(0).toLocaleUpperCase(localeOf(lang)) + text.slice(1);
