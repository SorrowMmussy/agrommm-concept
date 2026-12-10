// Checks on built HTML, as pure functions (tested in tests/unit/dist-checks.test.mjs).
// The pages are our own Astro output, so attributes are always double-quoted: a small
// tag reader is enough and keeps the gate free of extra dependencies.

/**
 * A product name that must never appear on this site or in this repository.
 * Assembled from pieces so that this file does not contain it either.
 */
export const BANNED_NAME = ['VI', 'VA', 'LIT'].join('');

/**
 * True when the text contains the banned name, in any letter case.
 * @param {string} text
 */
export const hasBannedName = (text) => text.toLowerCase().includes(BANNED_NAME.toLowerCase());

/** @param {string} value */
const decode = (value) =>
  // &amp; last, so "&amp;lt;" stays "&lt;" (no double unescaping).
  value.replace(/&quot;|&#34;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/**
 * Attributes of one opening tag, as a plain object. Attributes without a value are `true`.
 * @param {string} tag
 * @returns {Record<string, string | true>}
 */
export function attributesOf(tag) {
  /** @type {Record<string, string | true>} */
  const attributes = {};
  const inner = tag.replace(/^<[\w-]+/, '').replace(/\/?>$/, '');
  for (const match of inner.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*"([^"]*)")?/g)) {
    attributes[match[1].toLowerCase()] = match[2] === undefined ? true : decode(match[2]);
  }
  return attributes;
}

/**
 * Attributes of every `<name …>` tag in the HTML.
 * @param {string} html
 * @param {string} name
 */
export const tagsOf = (html, name) =>
  [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((match) => attributesOf(match[0]));

/**
 * Every id in the page.
 * @param {string} html
 */
export const idsOf = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => decode(match[1])));

const EXTERNAL = /^https?:\/\//i;

/**
 * True when `url` is on the site's own origin. Compares origins, so a look-alike host
 * (`https://site.example.evil.example/`) is not taken for the site.
 * @param {string} url
 * @param {string} siteOrigin
 */
export function isSameSite(url, siteOrigin) {
  try {
    return new URL(url).origin === new URL(siteOrigin).origin;
  } catch {
    return false;
  }
}
const OTHER_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Links and resources of a page.
 * `internal`: site-relative targets as { path, hash }. `external`: absolute URLs with the tag they came from.
 * @param {string} html
 */
export function referencesOf(html) {
  /** @type {{ path: string, hash: string }[]} */
  const internal = [];
  /** @type {{ tag: string, url: string, attributes: Record<string, string | true> }[]} */
  const external = [];
  /**
   * @param {string} tag
   * @param {string | true | undefined} url
   * @param {Record<string, string | true>} attributes
   */
  const add = (tag, url, attributes) => {
    if (typeof url !== 'string' || url === '') return;
    if (EXTERNAL.test(url)) external.push({ tag, url, attributes });
    else if (!OTHER_SCHEME.test(url)) {
      const [beforeHash, hash = ''] = url.split('#');
      internal.push({ path: beforeHash.split('?')[0], hash });
    }
  };
  for (const a of tagsOf(html, 'a')) add('a', a.href, a);
  for (const link of tagsOf(html, 'link')) add('link', link.href, link);
  for (const script of tagsOf(html, 'script')) add('script', script.src, script);
  for (const img of tagsOf(html, 'img')) add('img', img.src, img);
  return { internal, external };
}

/** A copy placeholder such as `{from}` that was never filled in. */
const PLACEHOLDER = /\{[a-z]\w*\}/gi;
/** Attributes whose text a visitor sees or hears. */
const TEXT_ATTRIBUTES = ['alt', 'title', 'aria-label', 'placeholder'];

/**
 * Placeholders left in what a visitor reads: the text of the page, the description and the
 * text attributes. Data attributes (words a script fills in later) are not read; pass the
 * HTML without its scripts.
 * @param {string} html
 * @returns {string[]}
 */
export function unfilledPlaceholders(html) {
  const texts = [html.replace(/<[^>]*>/g, ' ')];
  for (const tag of html.matchAll(/<[a-z][\w-]*\b[^>]*>/gi)) {
    const attributes = attributesOf(tag[0]);
    for (const key of TEXT_ATTRIBUTES) texts.push(String(attributes[key] ?? ''));
    if (attributes.name === 'description') texts.push(String(attributes.content ?? ''));
  }
  return [...new Set(texts.flatMap((text) => text.match(PLACEHOLDER) ?? []))];
}

const REQUIRED_CSP = ["default-src 'self'", "base-uri 'self'", "form-action 'none'", "object-src 'none'", "require-trusted-types-for 'script'"];

/**
 * Problems of one built page, as sentences. An empty list means the page passes.
 * @param {string} html
 * @param {{ langs: string[], siteOrigin: string, needsExampleTag?: boolean }} context
 * @returns {string[]}
 */
export function pageProblems(html, context) {
  /** @type {string[]} */
  const problems = [];
  const metas = tagsOf(html, 'meta');
  /** @param {string} name */
  const meta = (name) => metas.find((m) => m.name === name)?.content;

  if (hasBannedName(html)) problems.push('contains the banned product name');

  const robots = String(meta('robots') ?? '');
  if (!/\bnoindex\b/.test(robots) || !/\bnofollow\b/.test(robots)) problems.push('no <meta name="robots" content="noindex, nofollow">');

  const lang = tagsOf(html, 'html')[0]?.lang;
  if (typeof lang !== 'string' || lang === '') problems.push('<html> has no lang attribute');
  else if (!context.langs.includes(lang)) problems.push(`<html lang="${lang}"> is not a language of the site`);

  if (!/<title>[^<]+<\/title>/.test(html)) problems.push('no <title>');
  if (!/\sid="preview-banner"/.test(html)) problems.push('the preview banner is missing');
  if (meta('referrer') !== 'strict-origin-when-cross-origin') problems.push('no <meta name="referrer" content="strict-origin-when-cross-origin">');

  const csp = metas.find((m) => String(m['http-equiv']).toLowerCase() === 'content-security-policy')?.content;
  if (typeof csp !== 'string') problems.push('no Content-Security-Policy <meta>');
  else {
    for (const directive of REQUIRED_CSP) if (!csp.includes(directive)) problems.push(`the CSP lacks "${directive}"`);
    if (/'unsafe-inline'|'unsafe-eval'/.test(csp)) problems.push('the CSP allows unsafe-inline or unsafe-eval');
    if (html.indexOf('http-equiv="content-security-policy"') > html.search(/<script\b/i)) problems.push('a <script> comes before the CSP <meta>');
  }

  // Repeat until nothing changes, so a script tag hidden inside another one cannot survive.
  let body = html;
  for (let prev = ''; prev !== body; ) {
    prev = body;
    body = body.replace(/<script\b[\s\S]*?<\/script[^>]*>/gi, '');
  }
  if (/<[a-z][^>]*\sstyle="/i.test(body)) problems.push('an element has an inline style attribute (the CSP would block it)');
  if (/<[a-z][^>]*\son[a-z]+="/i.test(body)) problems.push('an element has an inline event handler (the CSP would block it)');
  for (const placeholder of unfilledPlaceholders(body)) problems.push(`the copy placeholder ${placeholder} was not filled in`);

  const { external } = referencesOf(html);
  for (const { tag, url, attributes } of external) {
    if (isSameSite(url, context.siteOrigin)) continue;
    if (tag !== 'a') problems.push(`loads ${url} from another origin`);
    else {
      const rel = String(attributes.rel ?? '').split(/\s+/);
      if (!rel.includes('noopener') || !rel.includes('noreferrer')) problems.push(`link to ${url} lacks rel="noopener noreferrer"`);
    }
  }

  if (context.needsExampleTag && !/class="[^"]*\bexample-tag\b/.test(html)) problems.push('shows example data without an "Example" tag');
  return problems;
}

/**
 * True when robots.txt tells every crawler to stay out.
 * @param {string} text
 */
export const robotsBlocksAll = (text) => {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/#.*/, '').trim().toLowerCase());
  return lines.includes('user-agent: *') && lines.includes('disallow: /');
};
