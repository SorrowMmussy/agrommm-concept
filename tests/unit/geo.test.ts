import { describe, expect, it } from 'vitest';
import { exampleField } from '../../src/data/example-data';
import { crossesItself, polygonAreaHa, type LatLng } from '../../src/lib/geo';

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

describe('crossesItself', () => {
  const [sw, se, ne, nw] = rectangle(55.2, 23.9, 300, 400);

  it('passes a field whose corners were clicked in order, either way round', () => {
    expect(crossesItself([sw, se, ne, nw])).toBe(false);
    expect(crossesItself([nw, ne, se, sw])).toBe(false);
    expect(crossesItself(exampleField)).toBe(false);
  });

  it('finds a "bow tie": two corners swapped', () => {
    expect(crossesItself([sw, se, nw, ne])).toBe(true);
    expect(crossesItself([sw, ne, se, nw])).toBe(true);
    // Its area is wrong: the two halves cancel out.
    expect(polygonAreaHa([sw, se, nw, ne])).toBeLessThan(polygonAreaHa([sw, se, ne, nw]) / 100);
  });

  it('finds a crossing anywhere in a longer outline, also through the closing edge', () => {
    const star: LatLng[] = [0, 2, 4, 1, 3].map((k) => {
      const angle = (k * 2 * Math.PI) / 5;
      return [55 + 0.01 * Math.cos(angle), 24 + 0.01 * Math.sin(angle)];
    });
    expect(crossesItself(star)).toBe(true);
    const zigzag: LatLng[] = [[55, 24], [55, 24.01], [55.01, 24.01], [55.01, 24.02], [55.02, 24.02], [54.995, 24.005]];
    expect(crossesItself(zigzag)).toBe(true);
  });

  it('passes a concave field (an L shape)', () => {
    const l: LatLng[] = [[55, 24], [55, 24.02], [55.01, 24.02], [55.01, 24.01], [55.02, 24.01], [55.02, 24]];
    expect(crossesItself(l)).toBe(false);
  });

  it('does not count a corner clicked twice, or edges that only touch', () => {
    expect(crossesItself([sw, se, se, ne, nw])).toBe(false);
    expect(crossesItself([sw, sw, se, ne, nw, nw])).toBe(false);
    // The fourth corner lies on the first edge: touching, not crossing.
    const mid: LatLng = [(sw[0] + se[0]) / 2, (sw[1] + se[1]) / 2];
    expect(crossesItself([sw, se, ne, mid, nw])).toBe(false);
  });

  it('has nothing to cross with fewer than four corners', () => {
    expect(crossesItself([])).toBe(false);
    expect(crossesItself([sw, se, ne])).toBe(false);
  });
});
