import { describe, expect, it } from 'vitest';
import { cropIds } from '../../src/data/crops';
import { downloadFiles, downloadHref } from '../../src/data/downloads';
import { events, testimonials, trials } from '../../src/data/example-data';
import { defaultLang, isLang, langs, localeOf } from '../../src/i18n/config';
import { allRoutes, askHref, cropHref, cropsHref, href, navMenu, navPages, otherLangs, pageKeys, pathOf, toolPages, trialMapHref } from '../../src/i18n/routes';
import { company, t, ui } from '../../src/i18n/ui';
import { bannerBootScript } from '../../src/lib/banner';

/** Every string in a copy tree, with its path. */
function strings(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, v]) => strings(v, `${path}.${key}`));
  return [];
}
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(' ');

describe('languages', () => {
  it('has the default language among the languages', () => {
    expect(langs).toContain(defaultLang);
    expect(isLang('lt')).toBe(true);
    expect(isLang('toString')).toBe(false);
    expect(isLang(undefined)).toBe(false);
  });
  it('has a locale that Intl understands for every language', () => {
    for (const lang of langs) expect(Intl.NumberFormat.supportedLocalesOf(localeOf(lang))).toHaveLength(1);
  });
  it('lists the other languages for the switch', () => {
    expect(otherLangs('lt')).toEqual(['en']);
    expect(otherLangs('en')).toEqual(['lt']);
  });
});

describe('routes', () => {
  it('serves the default language without a prefix', () => {
    expect(href('home', 'lt')).toBe('/');
    expect(href('home', 'en')).toBe('/en/');
    expect(href('field', 'lt')).toBe('/zemelapyje/');
    expect(href('field', 'en')).toBe('/en/map-calculation/');
    expect(cropHref('potato', 'lt')).toBe('/kulturos/bulves/');
    expect(cropHref('beans-peas', 'en')).toBe('/en/crops/beans-peas/');
    expect(pathOf({ page: 'crop', crop: 'hemp' }, 'lt')).toBe('/kulturos/kanapes/');
  });
  it('keeps the URLs the first version of the site had', () => {
    expect(allRoutes().filter((r) => r.lang === 'lt').map((r) => r.path)).toEqual([
      '/', '/rezultatai/', '/skaiciuokle/', '/zemelapyje/', '/apie/', '/partneriams/', '/kontaktai/',
      '/isbandykite-1-ha/', '/ar-laikas-naudoti/',
      '/kulturos/grand-mix/', '/kulturos/bulves/', '/kulturos/kukuruzai/', '/kulturos/rapsai/', '/kulturos/pupos-zirniai/', '/kulturos/kanapes/',
    ]);
  });
  it('builds every page in every language, each at its own URL', () => {
    const paths = allRoutes().map((r) => r.path);
    expect(paths).toHaveLength(langs.length * (pageKeys.length + cropIds.length));
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) expect(path).toMatch(/^\/([a-z0-9-]+\/)*$/);
  });
  it('builds the anchor links', () => {
    expect(cropsHref('en')).toBe('/en/#crops');
    expect(askHref('lt')).toBe('/kontaktai/#ask');
    expect(trialMapHref('en')).toBe('/en/results/#trial-map');
  });
  it('gives the new pages their own addresses', () => {
    expect(href('trial', 'lt')).toBe('/isbandykite-1-ha/');
    expect(href('trial', 'en')).toBe('/en/try-on-1-ha/');
    expect(href('timing', 'lt')).toBe('/ar-laikas-naudoti/');
    expect(href('timing', 'en')).toBe('/en/time-to-apply/');
  });
  it('reaches every page but home and contact from the menu, each once', () => {
    expect([...navPages].sort()).toEqual(pageKeys.filter((page) => page !== 'home' && page !== 'contact').sort());
    expect(new Set(navPages).size).toBe(navPages.length);
  });
  it('folds the three tools into one menu group, with a label and a hint for each', () => {
    const groups = navMenu.filter((item) => typeof item !== 'string');
    expect(groups).toEqual([{ group: 'tools', pages: toolPages }]);
    for (const lang of langs) {
      expect(t(lang).nav.tools).toBeTruthy();
      for (const page of toolPages) expect(t(lang).nav.toolHints[page]).toBeTruthy();
    }
  });
  it('has a menu label for every menu page', () => {
    for (const lang of langs) for (const page of navPages) expect(t(lang).nav[page]).toBeTruthy();
  });
});

describe('copy', () => {
  it('has no empty string in any language', () => {
    for (const lang of langs) for (const [path, text] of strings(ui[lang])) expect(text.trim(), `${lang}${path}`).not.toBe('');
  });
  it('uses the same placeholders in every language', () => {
    const reference = new Map(strings(ui[defaultLang]));
    for (const lang of otherLangs(defaultLang)) {
      for (const [path, text] of strings(ui[lang])) {
        expect(placeholders(text), `${lang}${path}`).toBe(placeholders(reference.get(path) ?? ''));
      }
    }
  });
  it('has the same number of list items in every language', () => {
    const count = (lang: (typeof langs)[number]) => strings(ui[lang]).length;
    for (const lang of langs) expect(count(lang)).toBe(count(defaultLang));
  });
  it('has no exclamation marks and no arrows typed as words', () => {
    for (const lang of langs) {
      for (const [path, text] of strings(ui[lang])) expect(text, `${lang}${path}`).not.toMatch(/[!→›»↗]|->/);
    }
  });
  it('writes example email addresses with a domain reserved for examples (RFC 2606), never a real one', () => {
    const reserved = /@(?:[\w-]+\.)*(?:example\.(?:com|net|org)|[\w-]+\.(?:example|test))$/;
    for (const lang of langs) {
      for (const [path, text] of strings(ui[lang])) {
        for (const address of text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []) {
          expect(address.replace(/\.$/, ''), `${lang}${path}`).toMatch(reserved);
        }
      }
    }
  });
  it('localises every example string', () => {
    for (const lang of langs) {
      for (const trial of trials) expect(trial.district[lang] && trial.soil[lang]).toBeTruthy();
      for (const item of testimonials) expect(item.farm[lang] && item.quote[lang]).toBeTruthy();
      for (const event of events) expect(event.date[lang] && event.place[lang]).toBeTruthy();
      expect(company.address[lang]).toBeTruthy();
    }
  });
});

describe('real company facts', () => {
  it('are unchanged', () => {
    expect(company.legalName).toBe('MB Agro MMM');
    expect(company.code).toBe('306626843');
    expect(company.phone).toBe('+370 698 84840');
    expect(company.phoneHref).toBe('tel:+37069884840');
    expect(company.address.lt).toBe('Šarkų g. 3, Muiželėnų k., Alytaus r.');
  });
});

describe('downloads', () => {
  it('names one file per language for the sheets and one certificate', () => {
    expect(downloadHref('resultSheet', 'lt')).toBe('/downloads/agrommm-result-sheet-lt.pdf');
    expect(downloadHref('technicalSheet', 'en')).toBe('/downloads/agrommm-technical-sheet-en.pdf');
    expect(downloadFiles.certificate()).toBe('agrommm-certificate-placeholder.pdf');
  });
});

describe('banner boot script', () => {
  it('is built from constants only and touches nothing but the banner class', () => {
    expect(bannerBootScript).toBe(
      'try{if(localStorage.getItem("agrommm-banner")==="off")document.documentElement.classList.add("banner-dismissed")}catch{}',
    );
  });
});
