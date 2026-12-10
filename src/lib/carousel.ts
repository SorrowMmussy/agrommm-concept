/** Index maths of the testimonial carousel. */

/** Wrap an index into `0 … count - 1`: stepping past the last slide returns to the first. */
export const wrapIndex = (index: number, count: number): number => (count > 0 ? ((index % count) + count) % count : 0);

/** Index of the slide whose left edge is closest to the scroll position. */
export function nearestIndex(offsets: readonly number[], scrollLeft: number): number {
  let best = 0;
  offsets.forEach((offset, i) => {
    if (Math.abs(offset - scrollLeft) < Math.abs(offsets[best] - scrollLeft)) best = i;
  });
  return best;
}
