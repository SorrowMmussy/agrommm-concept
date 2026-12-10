import { describe, expect, it } from 'vitest';
import { pricing, volumeDiscounts } from '../../src/data/example-data';
import { quoteTexts } from '../../src/lib/calculator-view';
import { chartSummary, chartTick, chartValue, wrapLabel, type ChartSpec } from '../../src/lib/chart';
import { formatters } from '../../src/lib/format';
import { quote } from '../../src/lib/pricing';

const plain = (text: string) => text.replace(/[  ]/g, ' ');

describe('quoteTexts', () => {
  const config = { askHref: '/kontaktai/#ask', unitKg: 'kg', packsValue: '{packs} × {size}' };

  it('shows the calculator result in Lithuanian', () => {
    const texts = quoteTexts(quote(100, pricing['grand-mix'], volumeDiscounts), pricing['grand-mix'], formatters('lt'), config);
    expect(Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, plain(v)]))).toEqual({
      amount: '10 kg',
      packs: '10 × 1 kg',
      perHa: '43 €',
      discount: '−5 %',
      total: '4 275 €',
    });
  });

  it('shows no minus when there is no discount', () => {
    const texts = quoteTexts(quote(30, pricing.potato, volumeDiscounts), pricing.potato, formatters('en'), config);
    expect(texts.discount).toBe('0%');
    expect(texts.total).toBe('€2,700');
    expect(plain(texts.packs)).toBe('6 × 1 kg');
  });
});

describe('chart texts', () => {
  const spec: ChartSpec = {
    labels: ['2024', '2025'],
    series: [
      { label: 'Control', data: [5.9, 6.8], colorVar: '--color-soil-400' },
      { label: 'Treated', data: [6.9, 7.7], colorVar: '--crop' },
    ],
    unit: { kind: 'unit', label: 't/ha' },
    horizontal: false,
  };

  it('formats values with their unit or as a signed per cent', () => {
    expect(plain(chartValue(6.9, spec.unit, formatters('lt')))).toBe('6,9 t/ha');
    expect(chartValue(-22, { kind: 'signedPct' }, formatters('en'))).toBe('−22%');
  });

  it('keeps the unit off the axis ticks, but keeps the per cent sign', () => {
    expect(chartTick(30, spec.unit, formatters('lt'))).toBe('30');
    expect(chartTick(-20, { kind: 'signedPct' }, formatters('en'))).toBe('−20%');
  });

  it('wraps long labels at spaces', () => {
    expect(wrapLabel('Augalui prieinamas fosforas', 14)).toEqual(['Augalui', 'prieinamas', 'fosforas']);
    expect(wrapLabel('Augalui prieinamas fosforas', 28)).toEqual(['Augalui prieinamas fosforas']);
    expect(wrapLabel('Plant-available phosphorus', 14)).toEqual(['Plant-available', 'phosphorus']);
    expect(wrapLabel('Root mass', 14)).toEqual(['Root mass']);
    expect(wrapLabel('', 14)).toEqual(['']);
  });

  it('describes the whole chart for screen readers', () => {
    expect(plain(chartSummary('Yield', spec, formatters('en')))).toBe(
      'Yield. 2024: Control 5.9 t/ha, Treated 6.9 t/ha; 2025: Control 6.8 t/ha, Treated 7.7 t/ha',
    );
  });
});
