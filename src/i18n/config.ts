/**
 * Languages of the site. The default language is served without a URL prefix,
 * every other language under `/<code>/`.
 *
 * To add a language: add it here, add its copy block in `ui.ts`, then run
 * `npm run check` and fill in every `Record<Lang, …>` it reports.
 */
export const languages = {
  lt: { locale: 'lt-LT' },
  en: { locale: 'en-GB' },
} as const;

export type Lang = keyof typeof languages;

export const langs = Object.keys(languages) as Lang[];
export const defaultLang: Lang = 'lt';

export const isLang = (value: unknown): value is Lang =>
  typeof value === 'string' && Object.hasOwn(languages, value);

/** BCP 47 locale used for number and currency formatting. */
export const localeOf = (lang: Lang): string => languages[lang].locale;

/** Language of the current document, read from `<html lang>`. */
export const documentLang = (): Lang => {
  const value = document.documentElement.lang;
  return isLang(value) ? value : defaultLang;
};
