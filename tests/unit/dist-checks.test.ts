import { describe, expect, it } from 'vitest';
import {
  attributesOf, BANNED_NAME, hasBannedName, idsOf, isSameSite, pageProblems, referencesOf, robotsBlocksAll, tagsOf,
} from '../../scripts/lib/html-checks.mjs';
import { resolveInRoot } from '../../scripts/lib/serve-dist.mjs';
import { urlOf } from '../../scripts/lib/pages.mjs';

const context = { langs: ['lt', 'en'], siteOrigin: 'https://agrommmdemo.denaskinderis.lt' };
const CSP = "default-src 'self';img-src 'self' data:;object-src 'none';base-uri 'self';form-action 'none';require-trusted-types-for 'script';trusted-types default; script-src 'self' 'sha256-abc='; style-src 'self' ;";

/** A page that passes every check. `change` edits it to break one thing. */
const page = (change: (html: string) => string = (html) => html) =>
  change(
    '<!DOCTYPE html><html lang="lt"><head><meta charset="utf-8">' +
      '<meta name="robots" content="noindex, nofollow">' +
      '<meta name="referrer" content="strict-origin-when-cross-origin">' +
      '<title>Agro MMM</title>' +
      `<meta http-equiv="content-security-policy" content="${CSP}">` +
      '<link rel="stylesheet" href="/_astro/a.css"></head>' +
      '<body><script>try{}catch{}</script><div id="preview-banner">Peržiūra</div>' +
      '<a href="/rezultatai/#trials">Rezultatai</a>' +
      '<a href="https://wa.me/37069884840" rel="noopener noreferrer" target="_blank">WhatsApp</a>' +
      '<span class="example-tag">Pavyzdys</span>' +
      '<script type="module" src="/_astro/a.js"></script></body></html>',
  );

describe('pageProblems', () => {
  it('passes a correct page', () => {
    expect(pageProblems(page(), { ...context, needsExampleTag: true })).toEqual([]);
  });

  it.each([
    ['the banned name', (h: string) => h.replace('Peržiūra', `Geriau nei ${BANNED_NAME.toLowerCase()}`), /banned product name/],
    ['a missing robots meta', (h: string) => h.replace('<meta name="robots" content="noindex, nofollow">', ''), /robots/],
    ['a robots meta that allows indexing', (h: string) => h.replace('noindex, nofollow', 'index, follow'), /robots/],
    ['a robots meta without nofollow', (h: string) => h.replace('noindex, nofollow', 'noindex'), /robots/],
    ['a missing lang', (h: string) => h.replace(' lang="lt"', ''), /no lang/],
    ['an unknown lang', (h: string) => h.replace('lang="lt"', 'lang="de"'), /not a language/],
    ['a missing banner', (h: string) => h.replace('id="preview-banner"', 'id="other"'), /banner/],
    ['a missing referrer policy', (h: string) => h.replace('strict-origin-when-cross-origin', 'unsafe-url'), /referrer/],
    ['a missing CSP', (h: string) => h.replace(/<meta http-equiv[^>]*>/, ''), /Content-Security-Policy/],
    ['a CSP with unsafe-inline', (h: string) => h.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"), /unsafe-inline/],
    ['a CSP without form-action', (h: string) => h.replace("form-action 'none';", ''), /form-action/],
    ['a CSP without Trusted Types', (h: string) => h.replace("require-trusted-types-for 'script';", ''), /require-trusted-types-for/],
    ['a script before the CSP', (h: string) => h.replace('<title>', '<script>1</script><title>'), /before the CSP/],
    ['an inline style', (h: string) => h.replace('<div id="preview-banner">', '<div id="preview-banner" style="color:red">'), /inline style/],
    ['an inline event handler', (h: string) => h.replace('<a href="/rezultatai/#trials">', '<a href="/rezultatai/" onclick="x()">'), /event handler/],
    ['an external link without rel', (h: string) => h.replace(' rel="noopener noreferrer"', ''), /noopener noreferrer/],
    ['an external link with only noopener', (h: string) => h.replace('noopener noreferrer', 'noopener'), /noopener noreferrer/],
    ['a script from another origin', (h: string) => h.replace('src="/_astro/a.js"', 'src="https://cdn.example.com/a.js"'), /another origin/],
    ['a stylesheet from another origin', (h: string) => h.replace('href="/_astro/a.css"', 'href="https://fonts.example.com/a.css"'), /another origin/],
    ['a placeholder left in the text', (h: string) => h.replace('Peržiūra', 'Dirva įšyla iki {from}–{to} °C'), /\{from\}.*\n.*\{to\}/],
    ['a placeholder left in the description', (h: string) => h.replace('<title>', '<meta name="description" content="Iki {from} °C"><title>'), /\{from\}/],
    ['a placeholder left in a label', (h: string) => h.replace('<a href="/rezultatai/#trials">', '<a href="/rezultatai/#trials" aria-label="{n} bandymai">'), /\{n\}/],
    ['a script from a host that only starts like the site', (h: string) => h.replace('src="/_astro/a.js"', 'src="https://agrommmdemo.denaskinderis.lt.evil.example/a.js"'), /another origin/],
  ])('reports %s', (_name, change, expected) => {
    expect(pageProblems(page(change), context).join('\n')).toMatch(expected);
  });

  it('asks for the example tag only on pages that show example data', () => {
    const untagged = page((h) => h.replace('<span class="example-tag">Pavyzdys</span>', ''));
    expect(pageProblems(untagged, context)).toEqual([]);
    expect(pageProblems(untagged, { ...context, needsExampleTag: true }).join()).toMatch(/Example/);
  });

  it('leaves placeholders in data attributes and scripts alone: a script fills them in', () => {
    const withData = page((h) => h.replace('<div id="preview-banner">', '<div id="preview-banner" data-count="{&quot;count&quot;:&quot;{n} iš {total}&quot;}">').replace('try{}', 'try{"{n}"}'));
    expect(pageProblems(withData, context)).toEqual([]);
  });

  it('allows absolute links to the site itself (hreflang alternates)', () => {
    const withAlternate = page((h) => h.replace('<title>', '<link rel="alternate" hreflang="en" href="https://agrommmdemo.denaskinderis.lt/en/"><title>'));
    expect(pageProblems(withAlternate, context)).toEqual([]);
  });
});

describe('isSameSite', () => {
  const origin = context.siteOrigin;
  it('accepts the site itself, with any path', () => {
    expect(isSameSite(`${origin}/`, origin)).toBe(true);
    expect(isSameSite(`${origin}/en/results/#trial-map`, origin)).toBe(true);
  });
  it('rejects look-alike hosts, other schemes and ports, and broken URLs', () => {
    expect(isSameSite('https://agrommmdemo.denaskinderis.lt.evil.example/', origin)).toBe(false);
    expect(isSameSite('https://agrommmdemo.denaskinderis.lt@evil.example/', origin)).toBe(false);
    expect(isSameSite('http://agrommmdemo.denaskinderis.lt/', origin)).toBe(false);
    expect(isSameSite('https://agrommmdemo.denaskinderis.lt:8443/', origin)).toBe(false);
    expect(isSameSite('not a url', origin)).toBe(false);
  });
});

describe('hasBannedName', () => {
  it('finds the name in any letter case', () => {
    expect(BANNED_NAME).toHaveLength(7);
    expect(hasBannedName(`x ${BANNED_NAME} y`)).toBe(true);
    expect(hasBannedName(BANNED_NAME.toLowerCase())).toBe(true);
    expect(hasBannedName('Agro MMM')).toBe(false);
  });
});

describe('reading tags', () => {
  it('reads attributes, with and without values', () => {
    expect(attributesOf('<a href="/x/?a=1&amp;b=2" download class="btn">')).toEqual({ href: '/x/?a=1&b=2', download: true, class: 'btn' });
    expect(tagsOf('<p><a href="/a/">A</a> <a href="/b/">B</a></p>', 'a').map((a) => a.href)).toEqual(['/a/', '/b/']);
  });
  it('does not mistake <article> for <a>', () => {
    expect(tagsOf('<article class="x"><a href="/a/">A</a></article>', 'a')).toHaveLength(1);
  });
  it('collects ids', () => {
    expect([...idsOf('<main id="main"><h2 id="crops">')]).toEqual(['main', 'crops']);
  });
  it('splits references into internal and external', () => {
    const refs = referencesOf(
      '<a href="/en/contact/?crop=potato#ask">x</a><a href="#main">skip</a><a href="tel:+370">call</a>' +
        '<a href="https://wa.me/1" rel="noopener noreferrer">w</a><img src="/favicon.svg"><script src="/_astro/a.js"></script>',
    );
    expect(refs.internal).toEqual([
      { path: '/en/contact/', hash: 'ask' },
      { path: '', hash: 'main' },
      { path: '/_astro/a.js', hash: '' },
      { path: '/favicon.svg', hash: '' },
    ]);
    expect(refs.external.map((r) => r.url)).toEqual(['https://wa.me/1']);
  });
});

describe('robotsBlocksAll', () => {
  it('accepts a file that blocks everything', () => {
    expect(robotsBlocksAll('# Concept preview\nUser-agent: *\nDisallow: /\n')).toBe(true);
  });
  it('rejects a file that lets crawlers in', () => {
    expect(robotsBlocksAll('User-agent: *\nDisallow:\n')).toBe(false);
    expect(robotsBlocksAll('User-agent: *\nAllow: /\n')).toBe(false);
    expect(robotsBlocksAll('User-agent: Googlebot\nDisallow: /\n')).toBe(false);
    expect(robotsBlocksAll('')).toBe(false);
  });
});

describe('script helpers', () => {
  it('maps built files to URLs', () => {
    expect(urlOf('index.html')).toBe('/');
    expect(urlOf('en/results/index.html')).toBe('/en/results/');
    expect(urlOf('404.html')).toBe('/404.html');
  });
  it('never resolves a path outside the served folder', () => {
    expect(resolveInRoot('/srv/dist', '/en/index.html')).toBe('/srv/dist/en/index.html');
    expect(resolveInRoot('/srv/dist', '/')).toBe('/srv/dist');
    expect(resolveInRoot('/srv/dist', '/../secret.txt')).toBeNull();
    expect(resolveInRoot('/srv/dist', '/%2e%2e/%2e%2e/etc/passwd')).toBeNull();
    expect(resolveInRoot('/srv/dist', '/..%2fdist-other/x')).toBeNull();
    expect(resolveInRoot('/srv/dist', '/%E0%A4%A')).toBeNull();
  });
});
