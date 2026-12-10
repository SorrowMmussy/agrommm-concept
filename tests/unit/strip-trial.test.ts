import { describe, expect, it } from 'vitest';
import { fieldEconomics, pricing } from '../../src/data/example-data';
import { formatters } from '../../src/lib/format';
import { harvestTexts, type HarvestConfig } from '../../src/lib/harvest-view';
import { costPerHa } from '../../src/lib/pricing';
import { atMoisture, compareStrips, isMoisture, isPrice, isYield, MOISTURE_LIMITS, PRICE_LIMITS, YIELD_LIMITS, type HarvestInput } from '../../src/lib/strip-trial';
import { stripDiagram } from '../../src/lib/strip-diagram';

const plain = (text: string) => text.replace(/[  ]/g, ' ');
const base: HarvestInput = { controlT: 6.8, treatedT: 7.7, controlMoisture: null, treatedMoisture: null, priceT: 200, supplementPerHa: 45 };

describe('atMoisture', () => {
  it('keeps the dry matter and changes only the water', () => {
    expect(atMoisture(10, 18, 14)).toBeCloseTo(9.535, 3);
    expect(atMoisture(10, 14, 14)).toBe(10);
    // 10 t at 18 % holds 8.2 t of dry matter, before and after.
    expect(atMoisture(10, 18, 14) * 0.86).toBeCloseTo(8.2, 10);
  });
});

describe('compareStrips', () => {
  it('compares the strips as weighed when no moisture is given', () => {
    const result = compareStrips(base);
    expect(result.valid).toBe(true);
    expect(result.moistureCorrected).toBe(false);
    expect(result.diffT).toBeCloseTo(0.9, 10);
    expect(result.diffPct).toBeCloseTo(13.235, 3);
    expect(result.valuePerHa).toBeCloseTo(180, 10);
    expect(result.netPerHa).toBeCloseTo(135, 10);
  });
  it('compares as weighed when only one moisture is given', () => {
    const result = compareStrips({ ...base, treatedMoisture: 16 });
    expect(result.moistureCorrected).toBe(false);
    expect(result.treatedAtControlT).toBe(7.7);
  });
  it('converts the treated yield to the moisture of the control strip', () => {
    const result = compareStrips({ ...base, controlMoisture: 14, treatedMoisture: 16 });
    expect(result.moistureCorrected).toBe(true);
    expect(result.treatedAtControlT).toBeCloseTo((7.7 * 84) / 86, 10);
    expect(result.diffT).toBeCloseTo(0.7209, 3);
  });
  it('does not count extra water as extra yield', () => {
    // The same dry matter, one strip harvested wetter: no difference.
    const result = compareStrips({ ...base, controlT: 8, treatedT: atMoisture(8, 14, 20), controlMoisture: 14, treatedMoisture: 20 });
    expect(result.diffT).toBeCloseTo(0, 10);
    expect(result.diffPct).toBeCloseTo(0, 10);
  });
  it('reports a loss as a loss', () => {
    const result = compareStrips({ ...base, treatedT: 6.5 });
    expect(result.diffT).toBeCloseTo(-0.3, 10);
    expect(result.diffPct).toBeLessThan(0);
    expect(result.valuePerHa).toBeCloseTo(-60, 10);
    expect(result.netPerHa).toBeCloseTo(-105, 10);
  });
  it('has no result without both yields in range', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, YIELD_LIMITS.max + 1]) {
      expect(compareStrips({ ...base, controlT: bad }).valid, String(bad)).toBe(false);
      expect(compareStrips({ ...base, treatedT: bad }).valid, String(bad)).toBe(false);
    }
  });
  it('treats a price or a cost that is not a positive number as zero', () => {
    expect(compareStrips({ ...base, priceT: Number.NaN }).valuePerHa).toBe(0);
    expect(compareStrips({ ...base, priceT: -5 }).valuePerHa).toBe(0);
    expect(compareStrips({ ...base, supplementPerHa: Number.NaN }).netPerHa).toBeCloseTo(180, 10);
  });
  it('ignores a moisture outside the limits', () => {
    expect(isMoisture(MOISTURE_LIMITS.max + 1)).toBe(false);
    expect(isMoisture(0)).toBe(false);
    expect(isMoisture(null)).toBe(false);
    expect(isMoisture(14)).toBe(true);
    expect(compareStrips({ ...base, controlMoisture: 14, treatedMoisture: 100 }).moistureCorrected).toBe(false);
  });
  it('accepts yields from hemp to potatoes', () => {
    expect(isYield(0.9)).toBe(true);
    expect(isYield(38)).toBe(true);
    expect(isYield(0)).toBe(false);
  });
});

describe('harvestTexts', () => {
  const config: HarvestConfig = { unitTPerHa: 't/ha', perHa: '/ha', noteCorrected: 'At {moisture}: {yield}.', noteAsWeighed: 'As weighed.' };

  it('shows the example trial of the results page with the prices of the map calculation', () => {
    const input = { ...base, priceT: fieldEconomics['grand-mix'].priceT, supplementPerHa: costPerHa(pricing['grand-mix']) };
    const texts = harvestTexts(compareStrips(input), input, formatters('lt'), config);
    expect(Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, plain(value)]))).toEqual({
      control: '6,8 t/ha',
      treated: '7,7 t/ha',
      diff: '+0,9 t/ha',
      pct: '+13 %',
      value: '+180 €/ha',
      cost: '45 €/ha',
      net: '+135 €/ha',
      note: 'As weighed.',
    });
  });
  it('says at which moisture the yields were compared', () => {
    const input = { ...base, controlMoisture: 14, treatedMoisture: 16 };
    const texts = harvestTexts(compareStrips(input), input, formatters('en'), config);
    expect(plain(texts.note)).toBe('At 14%: 7.52 t/ha.');
    expect(plain(texts.diff)).toBe('+0.72 t/ha');
  });
  it('writes a loss with a real minus sign', () => {
    const input = { ...base, treatedT: 6.5 };
    const texts = harvestTexts(compareStrips(input), input, formatters('en'), config);
    expect(plain(texts.diff)).toBe('−0.3 t/ha');
    expect(texts.pct).toBe('−4%');
    expect(texts.value).toBe('−€60/ha');
  });
});

describe('stripDiagram', () => {
  const d = stripDiagram();

  it('draws two pairs of strips, treated beside control, inside the field', () => {
    expect(d.strips.map((strip) => `${strip.kind}${strip.repeat ? ' (repeat)' : ''}`)).toEqual([
      'treated', 'control', 'treated (repeat)', 'control (repeat)',
    ]);
    for (const strip of d.strips) {
      expect(strip.y).toBeGreaterThanOrEqual(d.field.y);
      expect(strip.y + strip.height).toBeLessThanOrEqual(d.field.y + d.field.height);
    }
    // The strips of a pair touch: same soil, side by side.
    expect(d.strips[0].y + d.strips[0].height).toBe(d.strips[1].y);
  });
  it('gives all strips the same width', () => {
    expect(new Set(d.strips.map((strip) => strip.height)).size).toBe(1);
  });
  it('puts a stake at both ends of every strip edge', () => {
    expect(d.stakes).toHaveLength(12);
    expect(d.stakes.filter((stake) => stake.side === 'left')).toHaveLength(6);
    for (const stake of d.stakes) expect([d.field.x, d.field.x + d.field.width]).toContain(stake.x);
  });
  it('keeps everything inside the drawing', () => {
    expect(d.field.x + d.field.width).toBeLessThan(d.width);
    expect(d.field.y + d.field.height).toBeLessThan(d.height);
    expect(d.rows.every((y) => y > d.field.y && y < d.field.y + d.field.height)).toBe(true);
  });
});

describe('isPrice', () => {
  it('accepts an empty price and prices within the limits', () => {
    expect(isPrice(null)).toBe(true);
    expect(isPrice(0)).toBe(true);
    expect(isPrice(PRICE_LIMITS.max)).toBe(true);
    for (const crop of Object.keys(fieldEconomics) as (keyof typeof fieldEconomics)[]) expect(isPrice(fieldEconomics[crop].priceT), crop).toBe(true);
  });
  it('refuses a price above the limit, below zero or not a number', () => {
    expect(isPrice(PRICE_LIMITS.max + 1)).toBe(false);
    expect(isPrice(1e306)).toBe(false);
    expect(isPrice(-5)).toBe(false);
    expect(isPrice(Number.NaN)).toBe(false);
  });
});
