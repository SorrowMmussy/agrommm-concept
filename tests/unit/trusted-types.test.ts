import { afterEach, describe, expect, it, vi } from 'vitest';
import { mapHtml, tileSources } from '../../src/scripts/leaflet-map';
import { htmlGate, installHtmlPolicy } from '../../src/scripts/trusted-types';

describe('the HTML policy', () => {
  const gate = htmlGate(mapHtml);

  it("lets Leaflet's fixed strings and our credit lines through unchanged", () => {
    expect(gate('<span aria-hidden="true">+</span>')).toBe('<span aria-hidden="true">+</span>');
    expect(gate('')).toBe('');
    for (const tiles of Object.values(tileSources)) {
      expect([...mapHtml].some((html) => html.endsWith(tiles.attribution))).toBe(true);
    }
  });

  it('refuses everything else, also near misses', () => {
    expect(gate('<img src=x onerror=alert(1)>')).toBeNull();
    expect(gate('<span aria-hidden="true">+</span> ')).toBeNull();
    expect(gate('<SVG/>')).toBeNull();
    expect(gate(`${[...mapHtml].at(-1)}<script>1</script>`)).toBeNull();
  });

  it('holds only constants without a script or an event handler', () => {
    for (const html of mapHtml) expect(html).not.toMatch(/<script|\son\w+=|javascript:/i);
  });
});

describe('installHtmlPolicy', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('creates the default policy once, with the gate', () => {
    const createPolicy = vi.fn((name: string) => {
      factory.defaultPolicy = { name };
    });
    const factory: { defaultPolicy: unknown; createPolicy: typeof createPolicy } = { defaultPolicy: null, createPolicy };
    vi.stubGlobal('trustedTypes', factory);
    installHtmlPolicy(new Set(['<b>ok</b>']));
    installHtmlPolicy(new Set(['<b>ok</b>']));
    expect(createPolicy).toHaveBeenCalledTimes(1);
    const [name, rules] = createPolicy.mock.calls[0] as unknown as [string, { createHTML: (s: string) => string | null }];
    expect(name).toBe('default');
    expect(rules.createHTML('<b>ok</b>')).toBe('<b>ok</b>');
    expect(rules.createHTML('<b>no</b>')).toBeNull();
  });

  it('does nothing in a browser without Trusted Types', () => {
    vi.stubGlobal('trustedTypes', undefined);
    expect(() => installHtmlPolicy(mapHtml)).not.toThrow();
  });
});
