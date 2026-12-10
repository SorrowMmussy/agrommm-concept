/**
 * Every URL of the site comes from this file. `src/pages/[...path].astro`
 * builds one page per route and language from `allRoutes()`.
 *
 * To add a page: add its key and slugs here, add its view in
 * `src/pages/[...path].astro`, add its words in `ui.ts`.
 */
import { defaultLang, langs, type Lang } from './config';
import { cropIds, type CropId } from '../data/crops';

export const pageKeys = ['home', 'results', 'calculator', 'field', 'about', 'dealers', 'contact'] as const;
export type PageKey = (typeof pageKeys)[number];

/** A page of the site: one of the fixed pages, or the page of one crop. */
export type Route = { page: PageKey } | { page: 'crop'; crop: CropId };

/** URL slug of each page per language. The home page has none. */
const pageSlugs: Record<PageKey, Record<Lang, string>> = {
  home: { lt: '', en: '' },
  results: { lt: 'rezultatai', en: 'results' },
  calculator: { lt: 'skaiciuokle', en: 'calculator' },
  field: { lt: 'zemelapyje', en: 'map-calculation' },
  about: { lt: 'apie', en: 'about' },
  dealers: { lt: 'partneriams', en: 'dealers' },
  contact: { lt: 'kontaktai', en: 'contact' },
};

/** Folder that holds the crop pages. */
const cropFolder: Record<Lang, string> = { lt: 'kulturos', en: 'crops' };

const cropSlugs: Record<CropId, Record<Lang, string>> = {
  'grand-mix': { lt: 'grand-mix', en: 'grand-mix' },
  potato: { lt: 'bulves', en: 'potato' },
  maize: { lt: 'kukuruzai', en: 'maize' },
  rapeseed: { lt: 'rapsai', en: 'rapeseed' },
  'beans-peas': { lt: 'pupos-zirniai', en: 'beans-peas' },
  hemp: { lt: 'kanapes', en: 'hemp' },
};

/** Pages in the main menu, in order. The crops link and the contact button are added by the header. */
export const navPages = ['results', 'calculator', 'field', 'about', 'dealers'] as const satisfies readonly PageKey[];

/** Id of the crops section on the home page (the menu's "Crops" link points at it). */
export const CROPS_ANCHOR = 'crops';
/** Id of the question form on the contact page. */
export const ASK_ANCHOR = 'ask';

const segmentsOf = (route: Route, lang: Lang): string[] =>
  route.page === 'crop' ? [cropFolder[lang], cropSlugs[route.crop][lang]] : [pageSlugs[route.page][lang]];

/** Absolute path of a route in a language, always with a trailing slash: `/en/results/`. */
export function pathOf(route: Route, lang: Lang): string {
  const parts = [lang === defaultLang ? '' : lang, ...segmentsOf(route, lang)].filter(Boolean);
  return parts.length ? `/${parts.join('/')}/` : '/';
}

export const href = (page: PageKey, lang: Lang): string => pathOf({ page }, lang);
export const cropHref = (crop: CropId, lang: Lang): string => pathOf({ page: 'crop', crop }, lang);
export const cropsHref = (lang: Lang): string => `${href('home', lang)}#${CROPS_ANCHOR}`;
export const askHref = (lang: Lang): string => `${href('contact', lang)}#${ASK_ANCHOR}`;

export const otherLangs = (lang: Lang): Lang[] => langs.filter((l) => l !== lang);

/** Every page of the site in every language. */
export function allRoutes(): { lang: Lang; route: Route; path: string }[] {
  const routes: Route[] = [
    ...pageKeys.map((page) => ({ page })),
    ...cropIds.map((crop) => ({ page: 'crop' as const, crop })),
  ];
  return langs.flatMap((lang) => routes.map((route) => ({ lang, route, path: pathOf(route, lang) })));
}
