import { describe, expect, it } from 'vitest';
import config from '../../astro.config';
import { forecastRequest } from '../../src/data/apply-rules';
import { cspSourceOf, cspSources, outsideUrls } from '../../src/data/outside';
import { forecastUrl, districtPlace } from '../../src/lib/apply-timing';
import { districts } from '../../src/data/districts';

/** Does a CSP host-source with a path allow `url`? Scheme and host must match; a path ending in "/" is a prefix, otherwise exact. */
function allows(source: string, url: string): boolean {
  const s = new URL(source);
  const u = new URL(url);
  if (s.origin !== u.origin) return false;
  return s.pathname.endsWith('/') ? u.pathname.startsWith(s.pathname) : u.pathname === s.pathname;
}
const directive = (name: string): string[] => {
  const all = (config.security?.csp as { directives: string[] }).directives;
  return (all.find((d) => d.startsWith(`${name} `)) ?? '').split(/\s+/).slice(1);
};
const tile = (template: string) => template.replace('{z}', '7').replace('{x}', '73').replace('{y}', '40');

describe('CSP sources of the outside addresses', () => {
  it('narrows a tile template to the path before its placeholders', () => {
    expect(cspSourceOf(outsideUrls.satelliteTiles)).toBe('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/');
    expect(cspSourceOf(outsideUrls.streetTiles)).toBe('https://tile.openstreetmap.org/');
  });
  it('keeps an address without placeholders as one exact path, without its query', () => {
    expect(cspSourceOf(outsideUrls.forecast)).toBe('https://api.open-meteo.com/v1/forecast');
    expect(cspSourceOf('https://api.example.com/v1/x?key=1')).toBe('https://api.example.com/v1/x');
  });
  it('refuses what cannot be a safe source', () => {
    expect(() => cspSourceOf('http://tiles.example.com/{z}')).toThrow();
    expect(() => cspSourceOf('https://tiles.example.com/a;b/{z}')).toThrow();
    expect(() => cspSourceOf("https://tiles.example.com/'self'/{z}")).toThrow();
  });
  it('are the sources of the built policy', () => {
    expect(directive('img-src')).toEqual(["'self'", 'data:', ...cspSources.img]);
    expect(directive('connect-src')).toEqual(["'self'", ...cspSources.connect]);
  });
  it('allow the tiles and the forecast the pages ask for', () => {
    for (const template of [outsideUrls.satelliteTiles, outsideUrls.streetTiles]) {
      expect(directive('img-src').some((source) => source.startsWith('https:') && allows(source, tile(template)))).toBe(true);
    }
    const forecast = forecastUrl(districtPlace(districts[0]), forecastRequest);
    expect(directive('connect-src').some((source) => source.startsWith('https:') && allows(source, forecast))).toBe(true);
  });
  it('allow nothing else on those hosts', () => {
    const img = directive('img-src').filter((source) => source.startsWith('https:'));
    expect(img.some((source) => allows(source, 'https://server.arcgisonline.com/ArcGIS/rest/services/Other/MapServer/tile/7/40/73'))).toBe(false);
    expect(allows(cspSources.connect[0], 'https://api.open-meteo.com/v1/archive?latitude=1')).toBe(false);
    expect(allows(cspSources.connect[0], 'https://api.open-meteo.com/v1/forecast/extra')).toBe(false);
  });
});
