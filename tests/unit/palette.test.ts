// Contrast of the palette in src/styles/global.css (WCAG 2.2 AA).
// Text needs 4.5:1, large text and the edges of controls 3:1.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cropIds } from '../../src/data/crops';

const css = readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8');

const tokens = new Map([...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const cropColours = new Map(
  [...css.matchAll(/\[data-crop="([\w-]+)"\]\s*\{\s*--crop:\s*(#\w{6});\s*--crop-ink:\s*(#\w{6});\s*--crop-tint:\s*(#\w{6})/g)].map((m) => [
    m[1],
    { accent: m[2], ink: m[3], tint: m[4] },
  ]),
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
const token = (name: string): string => {
  const hex = tokens.get(name);
  if (!hex) throw new Error(`No --color-${name} in global.css`);
  return hex;
};

const TEXT = 4.5;
const LARGE_OR_EDGE = 3;

/** [foreground, background, minimum, where it is used] */
const pairs: [string, string, number, string][] = [
  ['soil-950', 'paper', TEXT, 'body text'],
  ['soil-800', 'paper', TEXT, 'lead text'],
  ['soil-800', 'paper-2', TEXT, 'lead text on page heroes'],
  ['soil-700', 'paper', TEXT, 'secondary text'],
  ['soil-700', 'paper-2', TEXT, 'secondary text on tinted sections'],
  ['soil-700', 'surface', TEXT, 'chart captions'],
  ['soil-700', 'field-100', TEXT, 'labels in the "with supplement" box'],
  ['soil-700', 'wheat-100', TEXT, 'nutrient numbers on wheat tiles'],
  ['soil-200', 'soil-900', TEXT, 'secondary text on dark panels'],
  ['soil-200', 'soil-950', TEXT, 'footer text'],
  ['soil-400', 'soil-950', TEXT, 'footer small print'],
  ['paper', 'soil-900', TEXT, 'text on dark panels'],
  ['paper', 'field-900', TEXT, 'text on the green call to action'],
  ['field-100', 'field-900', TEXT, 'secondary text on the green call to action'],
  ['wheat-100', 'soil-900', TEXT, 'preview banner'],
  ['wheat-200', 'soil-900', TEXT, 'link on the dark results section'],
  ['wheat-400', 'soil-900', TEXT, 'big figures on dark panels'],
  ['paper', 'field-700', TEXT, 'primary button'],
  ['paper', 'field-800', TEXT, 'primary button, hover'],
  ['paper', 'field-900', TEXT, 'primary button, pressed'],
  ['soil-950', 'wheat-400', TEXT, 'accent button'],
  ['soil-950', 'wheat-500', TEXT, 'accent button, hover'],
  ['paper', 'whatsapp', TEXT, 'WhatsApp button'],
  ['paper', 'whatsapp-dark', TEXT, 'WhatsApp button, hover'],
  ['field-700', 'paper', TEXT, 'positive figures, text links'],
  ['field-700', 'surface', TEXT, 'the "show as a table" link'],
  ['field-800', 'paper-2', TEXT, 'organic note'],
  ['field-800', 'field-100', TEXT, 'current page in the menu'],
  ['field-900', 'field-100', TEXT, 'notice text'],
  ['wheat-600', 'paper', TEXT, 'event dates'],
  ['wheat-700', 'wheat-100', TEXT, 'example-data tag'],
  ['error-700', 'paper', TEXT, 'error messages'],
  ['error-700', 'paper-2', TEXT, 'error messages on tinted sections'],
  ['soil-800', 'wheat-100', TEXT, 'certificate placeholder note'],
  ['line-strong', 'surface', LARGE_OR_EDGE, 'edge of text fields'],
  ['line-strong', 'paper', LARGE_OR_EDGE, 'edge of icon buttons'],
  ['line-strong', 'paper-2', LARGE_OR_EDGE, 'edge of text fields on tinted sections'],
  ['field-700', 'paper', LARGE_OR_EDGE, 'focus ring on light sections'],
  ['field-700', 'paper-2', LARGE_OR_EDGE, 'focus ring on tinted sections'],
  ['wheat-400', 'soil-900', LARGE_OR_EDGE, 'focus ring on dark sections'],
  ['wheat-400', 'field-900', LARGE_OR_EDGE, 'focus ring on the green call to action'],
  ['wheat-400', 'soil-950', LARGE_OR_EDGE, 'focus ring in the footer'],
  ['soil-400', 'surface', LARGE_OR_EDGE, 'control bars in charts'],
  ['field-700', 'surface', LARGE_OR_EDGE, 'treated bars in charts'],
  ['wheat-600', 'surface', LARGE_OR_EDGE, 'difference bars in charts'],
  ['soil-400', 'paper', LARGE_OR_EDGE, 'cost bars on the map page'],
  ['field-600', 'paper', LARGE_OR_EDGE, 'revenue bars on the map page'],
  ['field-800', 'field-100', TEXT, 'verdict "good to apply"'],
  ['soil-800', 'paper-2', TEXT, 'verdict "wait"'],
  ['rain-800', 'rain-100', TEXT, 'verdict "rain risk"'],
  ['rain-800', 'paper', TEXT, 'rain figures'],
  ['soil-700', 'surface', TEXT, 'verdict "no data", chart axis labels'],
  ['field-600', 'surface', LARGE_OR_EDGE, 'verdict icon "good"'],
  ['rain-600', 'surface', LARGE_OR_EDGE, 'rain bars, verdict icon "rain risk"'],
  ['soil-400', 'surface', LARGE_OR_EDGE, 'verdict icon "wait"'],
  ['line-strong', 'surface', LARGE_OR_EDGE, 'verdict icon "no data"'],
  ['soil-800', 'surface', LARGE_OR_EDGE, 'soil temperature line'],
  ['field-700', 'surface', LARGE_OR_EDGE, 'the "warm enough" line of the forecast chart'],
  ['wheat-600', 'surface', LARGE_OR_EDGE, 'the "now" line of the forecast chart'],
  ['paper', 'soil-950', TEXT, 'chart tooltip'],
  ['wheat-400', 'soil-900', LARGE_OR_EDGE, 'thermometer marker on the dark panel'],
  ['soil-200', 'soil-900', LARGE_OR_EDGE, 'thermometer track on the dark panel'],
];

describe('palette contrast', () => {
  it.each(pairs)('%s on %s is at least %s:1 (%s)', (fg, bg, min) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
  });
});

describe('crop colours', () => {
  it('has a colour set for every crop', () => {
    expect([...cropColours.keys()].sort()).toEqual([...cropIds].sort());
  });

  it.each(cropIds)('%s: ink is readable on paper and on its own tint', (crop) => {
    const { ink, tint } = cropColours.get(crop)!;
    expect(contrast(ink, token('paper'))).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(ink, token('surface'))).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(ink, tint)).toBeGreaterThanOrEqual(TEXT);
  });

  it.each(cropIds)('%s: body text is readable on the tint', (crop) => {
    expect(contrast(token('soil-800'), cropColours.get(crop)!.tint)).toBeGreaterThanOrEqual(TEXT);
  });
});

describe('colours outside the stylesheet', () => {
  it('the browser toolbar colour in the layout is the paper token', () => {
    const layout = readFileSync(new URL('../../src/layouts/Layout.astro', import.meta.url), 'utf8');
    expect(layout.match(/TOOLBAR_COLOUR = '(#[0-9a-f]{6})'/i)?.[1]).toBe(token('paper'));
  });
});
