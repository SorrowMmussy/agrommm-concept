import type { Lang } from './ui';
import { crops, type CropId } from '../data/crops';

export type PageKey = 'home' | 'results' | 'calculator' | 'field' | 'about' | 'dealers' | 'contact';

const paths: Record<PageKey, Record<Lang, string>> = {
  home: { lt: '/', en: '/en/' },
  results: { lt: '/rezultatai/', en: '/en/results/' },
  calculator: { lt: '/skaiciuokle/', en: '/en/calculator/' },
  field: { lt: '/zemelapyje/', en: '/en/map-calculation/' },
  about: { lt: '/apie/', en: '/en/about/' },
  dealers: { lt: '/partneriams/', en: '/en/dealers/' },
  contact: { lt: '/kontaktai/', en: '/en/contact/' },
};

export const href = (page: PageKey, lang: Lang) => paths[page][lang];

export const cropHref = (id: CropId, lang: Lang) => {
  const c = crops.find((x) => x.id === id)!;
  return lang === 'lt' ? `/kulturos/${c.slug.lt}/` : `/en/crops/${c.slug.en}/`;
};

export const other = (lang: Lang): Lang => (lang === 'lt' ? 'en' : 'lt');
