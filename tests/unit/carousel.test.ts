import { describe, expect, it } from 'vitest';
import { nearestIndex, wrapIndex } from '../../src/lib/carousel';

describe('wrapIndex', () => {
  it('wraps past both ends', () => {
    expect(wrapIndex(4, 4)).toBe(0);
    expect(wrapIndex(-1, 4)).toBe(3);
    expect(wrapIndex(2, 4)).toBe(2);
    expect(wrapIndex(-9, 4)).toBe(3);
  });
  it('is 0 for an empty carousel', () => {
    expect(wrapIndex(3, 0)).toBe(0);
  });
});

describe('nearestIndex', () => {
  const offsets = [0, 360, 720, 1080];
  it('finds the slide closest to the scroll position', () => {
    expect(nearestIndex(offsets, 0)).toBe(0);
    expect(nearestIndex(offsets, 170)).toBe(0);
    expect(nearestIndex(offsets, 190)).toBe(1);
    expect(nearestIndex(offsets, 5000)).toBe(3);
  });
  it('is 0 without slides', () => {
    expect(nearestIndex([], 100)).toBe(0);
  });
});
