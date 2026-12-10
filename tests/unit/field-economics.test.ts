import { describe, expect, it } from 'vitest';
import { cropIds } from '../../src/data/crops';
import { fieldEconomics, pricing, yieldGain } from '../../src/data/example-data';
import { barShare, costKeys, fieldBudget, usualCostPerHa, type FieldInput } from '../../src/lib/field-economics';
import { budgetBars, budgetTexts } from '../../src/lib/field-view';
import { formatters } from '../../src/lib/format';

const costs = { seed: 110, fertiliser: 330, protection: 170, machinery: 260, other: 80 };
const input: FieldInput = {
  areaHa: 10,
  yieldT: 6.5,
  priceT: 200,
  gainPct: 20,
  costs,
  pricing: { doseKgPerHa: 0.1, pricePerKg: 450, packKg: 1 },
};

describe('usualCostPerHa', () => {
  it('adds up every cost line', () => {
    expect(usualCostPerHa(costs)).toBe(950);
  });
});

describe('fieldBudget', () => {
  const b = fieldBudget(input);

  it('works out the budget without the supplement', () => {
    expect(b.without).toEqual({ cost: 9500, revenue: 13000, profit: 3500 });
  });

  it('adds the supplement cost and the extra harvest', () => {
    expect(b.supplementPerHa).toBe(45);
    expect(b.supplementCost).toBe(450);
    expect(b.with.cost).toBe(9950);
    expect(b.with.revenue).toBeCloseTo(15600, 6);
    expect(b.with.profit).toBeCloseTo(5650, 6);
    expect(b.extraYieldT).toBeCloseTo(13, 6);
    expect(b.extraRevenue).toBeCloseTo(2600, 6);
  });

  it('works out the surplus and the return per euro', () => {
    expect(b.surplus).toBeCloseTo(2150, 6);
    expect(b.surplusPerHa).toBeCloseTo(215, 6);
    expect(b.returnPerEuro).toBeCloseTo(2600 / 450, 6);
  });

  it('keeps the profit difference equal to the surplus', () => {
    expect(b.with.profit - b.without.profit).toBeCloseTo(b.surplus, 6);
  });

  it('gives zeros for an empty or broken input instead of NaN', () => {
    const empty = fieldBudget({ ...input, areaHa: 0 });
    expect(empty.surplus).toBe(0);
    expect(empty.surplusPerHa).toBe(0);
    expect(empty.returnPerEuro).toBe(0);
    const broken = fieldBudget({ ...input, areaHa: Number.NaN, yieldT: -4, priceT: Number.POSITIVE_INFINITY });
    for (const value of [broken.surplus, broken.with.cost, broken.with.revenue, broken.extraYieldT]) expect(value).toBe(0);
  });

  it('can show a loss when the gain does not pay for the supplement', () => {
    const poor = fieldBudget({ ...input, yieldT: 1, priceT: 100, gainPct: 10 });
    expect(poor.surplus).toBeCloseTo(10 * (10 - 45), 6);
  });
});

describe('barShare and budgetBars', () => {
  it('scales to the largest amount and clamps', () => {
    expect(barShare(50, 200)).toBe(25);
    expect(barShare(300, 200)).toBe(100);
    expect(barShare(-5, 200)).toBe(0);
    expect(barShare(5, 0)).toBe(0);
  });
  it('never gives a width that is not a number', () => {
    expect(barShare(Infinity, Infinity)).toBe(0);
    expect(barShare(Number.NaN, 200)).toBe(0);
    expect(barShare(50, Number.NaN)).toBe(0);
    const huge = budgetBars(fieldBudget({ ...input, areaHa: 1e306 }));
    for (const share of Object.values(huge)) expect(Number.isFinite(share)).toBe(true);
  });
  it('gives the largest amount a full bar', () => {
    const bars = budgetBars(fieldBudget(input));
    expect(bars.withRevenue).toBe(100);
    expect(bars.withoutCost).toBeCloseTo((9500 / 15600) * 100, 6);
  });
});

describe('budgetTexts', () => {
  it('formats every output of the page', () => {
    const text = budgetTexts(fieldBudget(input), input, formatters('en'), { unitHa: 'ha', unitT: 't' });
    expect(text).toMatchObject({
      gain: '20%',
      areaTitle: '10 ha',
      'cost.seed': '€110',
      supplementPerHa: '€45',
      totalPerHa: '€950',
      totalPerHaWith: '€995',
      withoutProfit: '€3,500',
      withProfit: '€5,650',
      extraYield: '13 t',
      extraRevenue: '€2,600',
      supplementCost: '€450',
      returnPerEuro: '€5.78',
      surplus: '+€2,150',
      surplusPerHa: '+€215',
    });
  });
});

describe('the example farm budgets', () => {
  it('have every cost line for every crop', () => {
    for (const crop of cropIds) {
      for (const key of costKeys) expect(fieldEconomics[crop].costs[key], `${crop}.${key}`).toBeGreaterThanOrEqual(0);
    }
  });
  it('give a positive surplus at the default gain on 10 ha', () => {
    for (const crop of cropIds) {
      const e = fieldEconomics[crop];
      const b = fieldBudget({ areaHa: 10, yieldT: e.yieldT, priceT: e.priceT, gainPct: yieldGain.default, costs: e.costs, pricing: pricing[crop] });
      expect(b.surplus, crop).toBeGreaterThan(0);
    }
  });
  it('keep the default gain inside the slider range', () => {
    expect(yieldGain.default).toBeGreaterThanOrEqual(yieldGain.min);
    expect(yieldGain.default).toBeLessThanOrEqual(yieldGain.max);
  });
});
