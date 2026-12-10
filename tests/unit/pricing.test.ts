import { describe, expect, it } from 'vitest';
import { cropIds } from '../../src/data/crops';
import { PRICE_PER_KG, pricing, volumeDiscounts } from '../../src/data/example-data';
import { AREA_LIMITS, costPerHa, discountPct, isAreaInRange, quote } from '../../src/lib/pricing';

const grandMix = { doseKgPerHa: 0.1, pricePerKg: 450, packKg: 1 };
const tiers = [{ fromHa: 100, pct: 5 }, { fromHa: 300, pct: 10 }];

describe('isAreaInRange', () => {
  it('accepts the limits and everything between', () => {
    expect(isAreaInRange(AREA_LIMITS.min)).toBe(true);
    expect(isAreaInRange(AREA_LIMITS.max)).toBe(true);
    expect(isAreaInRange(12.5)).toBe(true);
  });
  it('rejects everything else', () => {
    for (const bad of [0, 0.99, 10_000.1, -5, Number.NaN, Number.POSITIVE_INFINITY]) expect(isAreaInRange(bad)).toBe(false);
  });
});

describe('discountPct', () => {
  it('picks the highest tier the area reaches', () => {
    expect(discountPct(99.9, tiers)).toBe(0);
    expect(discountPct(100, tiers)).toBe(5);
    expect(discountPct(299, tiers)).toBe(5);
    expect(discountPct(300, tiers)).toBe(10);
    expect(discountPct(10_000, tiers)).toBe(10);
  });
  it('does not depend on the order of the tiers', () => {
    expect(discountPct(500, [...tiers].reverse())).toBe(10);
  });
  it('is 0 without tiers', () => {
    expect(discountPct(500, [])).toBe(0);
  });
});

describe('quote', () => {
  it('prices 100 ha of Grand Mix: 10 kg, 10 packs, 5 % off', () => {
    expect(quote(100, grandMix, tiers)).toEqual({ productKg: 10, packs: 10, discountPct: 5, total: 4275, perHa: 42.75 });
  });

  it('rounds the dose up to whole packs', () => {
    const q = quote(12, grandMix, tiers);
    expect(q.productKg).toBe(1.2);
    expect(q.packs).toBe(2);
    expect(q.total).toBe(900);
    expect(q.perHa).toBe(75);
  });

  it('does not add a pack because of float noise (1.1 × 50 is 55.00000000000001)', () => {
    const heavyDose = { ...grandMix, doseKgPerHa: 1.1 };
    expect(1.1 * 50).toBeGreaterThan(55); // the noise is real: a plain Math.ceil would give 56
    expect(quote(50, heavyDose, []).packs).toBe(55);
    expect(quote(50, heavyDose, []).productKg).toBe(55);
  });

  it('gives the exact pack count for every whole area from 1 to 1 000 ha', () => {
    expect(quote(30, grandMix, tiers).packs).toBe(3);
    expect(quote(70, grandMix, tiers).total).toBe(3150);
    for (let ha = 1; ha <= 1000; ha++) {
      expect(quote(ha, grandMix, []).packs, `${ha} ha`).toBe(Math.ceil(ha / 10));
    }
  });

  it('handles packs of another size', () => {
    const q = quote(40, { doseKgPerHa: 0.2, pricePerKg: 450, packKg: 5 }, []);
    expect(q.productKg).toBe(8);
    expect(q.packs).toBe(2);
    expect(q.total).toBe(4500);
  });

  it('gives 0 per hectare for no area instead of dividing by zero', () => {
    expect(quote(0, grandMix, tiers)).toEqual({ productKg: 0, packs: 0, discountPct: 0, total: 0, perHa: 0 });
  });
});

describe('the price data', () => {
  it('uses the real price of 450 EUR per kg for every crop, in 1 kg packs', () => {
    expect(PRICE_PER_KG).toBe(450);
    for (const crop of cropIds) {
      expect(pricing[crop].pricePerKg, crop).toBe(450);
      expect(pricing[crop].packKg, crop).toBe(1);
    }
  });
  it('costs dose × price per hectare', () => {
    expect(costPerHa(pricing['grand-mix'])).toBe(45);
    expect(costPerHa(pricing.potato)).toBe(90);
  });
  it('has volume discounts that grow with the area', () => {
    const sorted = [...volumeDiscounts].sort((a, b) => a.fromHa - b.fromHa);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].pct).toBeGreaterThan(sorted[i - 1].pct);
  });
});
