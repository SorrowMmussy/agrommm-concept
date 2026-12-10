import { describe, expect, it } from 'vitest';
import { cropIds, isCropId } from '../../src/data/crops';
import { areaFromParam, cropFromParam, parseDecimal, quoteHref, readPrefill } from '../../src/lib/params';

const HOSTILE = [
  '"]<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  'potato"] , body, input[value="',
  'javascript:alert(1)',
  '../../etc/passwd',
  'POTATO',
  ' potato',
  'potato ',
  '__proto__',
  'constructor',
  'toString',
  '',
];

describe('cropFromParam', () => {
  it('accepts every crop id', () => {
    for (const crop of cropIds) expect(cropFromParam(crop)).toBe(crop);
  });
  it('drops everything that is not exactly a crop id', () => {
    for (const value of HOSTILE) expect(cropFromParam(value), JSON.stringify(value)).toBeNull();
    expect(cropFromParam(null)).toBeNull();
    expect(cropFromParam(undefined)).toBeNull();
  });
  it('narrows only strings', () => {
    expect(isCropId(0)).toBe(false);
    expect(isCropId(['potato'])).toBe(false);
    expect(isCropId({ toString: () => 'potato' })).toBe(false);
  });
});

describe('parseDecimal', () => {
  it('reads dot and comma decimals', () => {
    expect(parseDecimal('120')).toBe(120);
    expect(parseDecimal('12.5')).toBe(12.5);
    expect(parseDecimal('12,5')).toBe(12.5);
    expect(parseDecimal(' 7 ')).toBe(7);
  });
  it('rejects everything that is not a plain number', () => {
    for (const value of ['', ' ', 'abc', '1e9', '0x10', '-5', '+5', '1.2.3', '1,2,3', '12ha', 'Infinity', 'NaN', '１２', '1 000', '1234567'])
      expect(Number.isNaN(parseDecimal(value)), JSON.stringify(value)).toBe(true);
  });
});

describe('areaFromParam', () => {
  it('accepts numbers within the calculator limits', () => {
    expect(areaFromParam('1')).toBe(1);
    expect(areaFromParam('120')).toBe(120);
    expect(areaFromParam('10000')).toBe(10000);
    expect(areaFromParam('12,5')).toBe(12.5);
  });
  it('rounds to one decimal', () => {
    expect(areaFromParam('12.349')).toBe(12.3);
  });
  it('drops numbers out of range and everything else', () => {
    for (const value of ['0', '0.5', '10001', '99999', '1e3', '-10', 'abc', '', '<b>5</b>', '5; DROP TABLE'])
      expect(areaFromParam(value), JSON.stringify(value)).toBeNull();
    expect(areaFromParam(null)).toBeNull();
  });
  it('takes other limits', () => {
    expect(areaFromParam('0.5', { min: 0.1, max: 5 })).toBe(0.5);
    expect(areaFromParam('6', { min: 0.1, max: 5 })).toBeNull();
  });
});

describe('readPrefill', () => {
  it('reads the two whitelisted parameters', () => {
    expect(readPrefill('?crop=maize&ha=50')).toEqual({ crop: 'maize', ha: 50 });
  });
  it('ignores every other parameter', () => {
    expect(readPrefill('?name=%3Cscript%3E&message=spam&email=a@b.c')).toEqual({ crop: null, ha: null });
  });
  it('keeps the good value when the other one is bad', () => {
    expect(readPrefill('?crop=nope&ha=12')).toEqual({ crop: null, ha: 12 });
    expect(readPrefill('?crop=hemp&ha=1e99')).toEqual({ crop: 'hemp', ha: null });
  });
  it('uses the first value when a parameter is repeated', () => {
    expect(readPrefill('?crop=potato&crop=%3Cimg%3E')).toEqual({ crop: 'potato', ha: null });
  });
  it('copes with an empty query', () => {
    expect(readPrefill('')).toEqual({ crop: null, ha: null });
  });
});

describe('quoteHref', () => {
  it('builds the link to the question form', () => {
    expect(quoteHref('/kontaktai/#ask', 'potato', 30)).toBe('/kontaktai/?crop=potato&ha=30#ask');
    expect(quoteHref('/en/contact/#ask', 'beans-peas', 12.34)).toBe('/en/contact/?crop=beans-peas&ha=12.3#ask');
  });
  it('leaves the area out when it is unknown or out of range', () => {
    expect(quoteHref('/kontaktai/#ask', 'hemp', null)).toBe('/kontaktai/?crop=hemp#ask');
    expect(quoteHref('/kontaktai/#ask', 'hemp', 0)).toBe('/kontaktai/?crop=hemp#ask');
    expect(quoteHref('/kontaktai/#ask', 'hemp', Number.NaN)).toBe('/kontaktai/?crop=hemp#ask');
  });
  it('works without an anchor', () => {
    expect(quoteHref('/kontaktai/', 'maize', 5)).toBe('/kontaktai/?crop=maize&ha=5');
  });
  it('round-trips through readPrefill', () => {
    const url = new URL(quoteHref('/kontaktai/#ask', 'rapeseed', 240.5), 'https://example.test');
    expect(readPrefill(url.search)).toEqual({ crop: 'rapeseed', ha: 240.5 });
  });
});
