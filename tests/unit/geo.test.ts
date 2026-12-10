import { describe, expect, it } from 'vitest';
import { exampleField } from '../../src/data/example-data';
import { polygonAreaHa, type LatLng } from '../../src/lib/geo';

/** A rectangle `heightM` × `widthM` metres with its south-west corner at [lat, lng]. */
function rectangle(lat: number, lng: number, heightM: number, widthM: number): LatLng[] {
  const metresPerDegree = (Math.PI / 180) * 6_378_137;
  const dLat = heightM / metresPerDegree;
  const dLng = widthM / (metresPerDegree * Math.cos(((lat + dLat / 2) * Math.PI) / 180));
  return [[lat, lng], [lat, lng + dLng], [lat + dLat, lng + dLng], [lat + dLat, lng]];
}

describe('polygonAreaHa', () => {
  it('measures a 1 km square in Lithuania as 100 ha (within 0.1 %)', () => {
    expect(polygonAreaHa(rectangle(55.2, 23.9, 1000, 1000))).toBeCloseTo(100, 0);
    expect(Math.abs(polygonAreaHa(rectangle(55.2, 23.9, 1000, 1000)) - 100)).toBeLessThan(0.1);
  });

  it('measures a 200 m × 500 m field as 10 ha', () => {
    expect(Math.abs(polygonAreaHa(rectangle(54.4, 24.05, 200, 500)) - 10)).toBeLessThan(0.01);
  });

  it('does not depend on the direction the corners were clicked in', () => {
    const field = rectangle(55.2, 23.9, 300, 400);
    expect(polygonAreaHa([...field].reverse())).toBeCloseTo(polygonAreaHa(field), 9);
  });

  it('does not depend on which corner comes first', () => {
    const [first, ...rest] = exampleField;
    expect(polygonAreaHa([...rest, first])).toBeCloseTo(polygonAreaHa(exampleField), 9);
  });

  it('is 0 for fewer than three corners', () => {
    expect(polygonAreaHa([])).toBe(0);
    expect(polygonAreaHa([[55, 24]])).toBe(0);
    expect(polygonAreaHa([[55, 24], [55.1, 24.1]])).toBe(0);
  });

  it('is 0 for corners on one line', () => {
    expect(polygonAreaHa([[55, 24], [55, 24.1], [55, 24.2]])).toBeCloseTo(0, 6);
  });

  it('gives the example field a believable size', () => {
    const area = polygonAreaHa(exampleField);
    expect(area).toBeGreaterThan(15);
    expect(area).toBeLessThan(40);
  });
});
