import { describe, expect, it } from 'vitest';
import { fill, formatters, pctChange, round } from '../../src/lib/format';

/** Intl puts no-break spaces between digits and units: compare with plain spaces. */
const plain = (text: string) => text.replace(/[  ]/g, ' ');

describe('formatters', () => {
  const lt = formatters('lt');
  const en = formatters('en');

  it('formats whole euros per locale', () => {
    expect(plain(lt.eur(4275))).toBe('4 275 €');
    expect(en.eur(4275)).toBe('€4,275');
    expect(plain(lt.eur(1349.6))).toBe('1 350 €');
  });

  it('formats euros with cents', () => {
    expect(plain(lt.eurCents(5.777))).toBe('5,78 €');
    expect(en.eurCents(5)).toBe('€5.00');
  });

  it('puts a plus on gains and a real minus on losses', () => {
    expect(plain(lt.signedEur(2150))).toBe('+2 150 €');
    expect(plain(lt.signedEur(-320))).toBe('−320 €');
    expect(en.signedEur(-320)).toBe('−€320');
    expect(plain(lt.signedEur(0))).toBe('0 €');
  });

  it('formats per cent from whole numbers', () => {
    expect(plain(lt.pct(18))).toBe('18 %');
    expect(en.pct(18)).toBe('18%');
    expect(plain(lt.signedPct(18))).toBe('+18 %');
    expect(plain(lt.signedPct(-22))).toBe('−22 %');
    expect(en.signedPct(-5)).toBe('−5%');
    expect(en.signedPct(0)).toBe('0%');
  });

  it('writes zero without a sign, however it was reached', () => {
    expect(lt.fixed(-0.04, 1)).toBe('0,0');
    expect(en.fixed(-0, 1)).toBe('0.0');
    expect(en.num(-0.004, 2)).toBe('0');
    expect(plain(lt.unit(-0.01, 'mm'))).toBe('0 mm');
    expect(lt.fixed(-0.06, 1)).toBe('−0,1');
    expect(en.fixed(-10.04, 1)).toBe('−10.0');
  });

  it('writes a zero amount or per cent without a sign', () => {
    expect(plain(lt.eur(-0))).toBe('0 €');
    expect(plain(lt.eur(-0.4))).toBe('0 €');
    expect(en.eur(-0.49)).toBe('€0');
    expect(en.eurCents(-0.004)).toBe('€0.00');
    expect(plain(lt.pct(-0.3))).toBe('0 %');
    expect(en.pct(-0)).toBe('0%');
    // From half a unit on, the amount is not zero and keeps its minus, rounded as Intl rounds.
    expect(en.eur(-0.5)).toBe('−€1');
    expect(en.eurCents(-0.005)).toBe('−€0.01');
    expect(plain(lt.pct(-0.5))).toBe('−1 %');
    expect(plain(lt.eur(-1234.5))).toBe('−1 235 €');
  });

  it('puts a plus on a plain gain, a real minus on a loss and nothing on zero', () => {
    expect(lt.signed(0.9)).toBe('+0,9');
    expect(en.signed(-0.31, 2)).toBe('−0.31');
    expect(en.signed(0)).toBe('0');
    expect(lt.signed(Number.NaN)).toBe('0');
  });

  it('formats plain numbers and units', () => {
    expect(plain(lt.num(10000, 0))).toBe('10 000');
    expect(en.num(10000, 0)).toBe('10,000');
    expect(lt.num(12.345)).toBe('12,3');
    expect(lt.fixed(6, 1)).toBe('6,0');
    expect(en.fixed(33.9, 1)).toBe('33.9');
    expect(lt.unit(12.5, 'ha')).toBe('12,5 ha');
    expect(en.unit(100, 'g/ha', 0)).toBe('100 g/ha');
  });

  it('never prints NaN or Infinity', () => {
    expect(plain(lt.eur(Number.NaN))).toBe('0 €');
    expect(en.unit(Number.POSITIVE_INFINITY, 'ha')).toBe('0 ha');
  });

  it('returns the same formatter object for a language', () => {
    expect(formatters('lt')).toBe(lt);
  });
});

describe('fill', () => {
  it('replaces named placeholders', () => {
    expect(fill('from {min} to {max} ha', { min: 1, max: '10 000' })).toBe('from 1 to 10 000 ha');
  });
  it('leaves unknown placeholders alone', () => {
    expect(fill('{n} of {total}', { n: 2 })).toBe('2 of {total}');
  });
  it('does not read inherited properties', () => {
    expect(fill('{toString}', {})).toBe('{toString}');
  });
});

describe('pctChange', () => {
  it('rounds to a whole per cent', () => {
    expect(pctChange(6.8, 7.7)).toBe(13);
    expect(pctChange(28.4, 33.9)).toBe(19);
    expect(pctChange(10, 9)).toBe(-10);
  });
  it('is 0 when there is nothing to compare with', () => {
    expect(pctChange(0, 5)).toBe(0);
  });
});

describe('round', () => {
  it('removes binary float noise', () => {
    expect(round(0.1 * 3, 1)).toBe(0.3);
    expect(round(0.1 * 30, 6)).toBe(3);
    expect(round(12.349, 1)).toBe(12.3);
    expect(round(12.35, 1)).toBe(12.4);
    expect(round(2.5)).toBe(3);
  });
  it('turns NaN into 0', () => {
    expect(round(Number.NaN, 1)).toBe(0);
  });
  it('rounds negative halves away from zero, like positive ones', () => {
    expect(round(-1.25, 1)).toBe(-1.3);
    expect(round(-2.5)).toBe(-3);
    expect(round(-12.35, 1)).toBe(-12.4);
    expect(round(-0.1 * 3, 1)).toBe(-0.3);
    for (const value of [0.05, 1.25, 2.5, 7.45, 12.35, 99.95]) {
      expect(round(-value, 1)).toBe(-round(value, 1));
    }
  });
  it('gives zero without a sign', () => {
    expect(Object.is(round(-0.04, 1), 0)).toBe(true);
    expect(Object.is(round(-0), 0)).toBe(true);
  });
});
