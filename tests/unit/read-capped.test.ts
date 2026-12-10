import { describe, expect, it } from 'vitest';
import { readCapped } from '../../src/lib/read-capped';

const bytes = (text: string) => new TextEncoder().encode(text);

/** A body that hands out `chunk` again and again, `times` times (forever when `times` is Infinity). Counts what was pulled. */
function streamOf(chunk: Uint8Array, times: number) {
  const stats = { pulled: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (stats.pulled >= times) {
        controller.close();
        return;
      }
      stats.pulled += 1;
      controller.enqueue(chunk);
    },
    cancel() {
      stats.cancelled = true;
    },
  }, { highWaterMark: 0 });
  return { body, stats };
}

describe('readCapped', () => {
  it('returns a body within the limit as text', async () => {
    expect(await readCapped(new Response('{"a":1}'), 100)).toBe('{"a":1}');
    expect(await readCapped(new Response('12345'), 5)).toBe('12345');
  });

  it('returns an empty body as an empty text', async () => {
    expect(await readCapped(new Response(null), 10)).toBe('');
    expect(await readCapped(new Response(''), 10)).toBe('');
  });

  it('refuses a body one byte over the limit', async () => {
    expect(await readCapped(new Response('123456'), 5)).toBeNull();
  });

  it('stops reading an endless body as soon as the limit is passed, and cancels the download', async () => {
    const { body, stats } = streamOf(bytes('x'.repeat(1000)), Number.POSITIVE_INFINITY);
    expect(await readCapped(new Response(body), 5_000)).toBeNull();
    expect(stats.pulled).toBeLessThanOrEqual(7);
    expect(stats.cancelled).toBe(true);
  });

  it('reads a body that arrives in many chunks', async () => {
    const { body, stats } = streamOf(bytes('ab'), 50);
    expect(await readCapped(new Response(body), 100)).toBe('ab'.repeat(50));
    expect(stats.pulled).toBe(50);
  });

  it('refuses a declared length over the limit without reading', async () => {
    const { body, stats } = streamOf(bytes('x'), 10);
    const response = new Response(body, { headers: { 'content-length': '1000000' } });
    expect(await readCapped(response, 1000)).toBeNull();
    expect(stats.pulled).toBe(0);
  });

  it('ignores a declared length that is not a number', async () => {
    const response = new Response('{}', { headers: { 'content-length': 'abc' } });
    expect(await readCapped(response, 10)).toBe('{}');
  });

  it('keeps a character that is split between two chunks', async () => {
    const encoded = bytes('°C');
    const chunks = [encoded.slice(0, 1), encoded.slice(1)];
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = chunks.shift();
        if (next) controller.enqueue(next);
        else controller.close();
      },
    });
    expect(await readCapped(new Response(body), 10)).toBe('°C');
  });

  it('counts bytes, not characters', async () => {
    // "°" is two bytes in UTF-8.
    expect(await readCapped(new Response('°°°'), 5)).toBeNull();
    expect(await readCapped(new Response('°°°'), 6)).toBe('°°°');
  });
});
