/**
 * Reads the body of an answer from outside as text, with a size limit that holds while
 * reading: the download stops as soon as the limit is passed, so an oversized answer
 * is never held in memory in full.
 */

/**
 * The body as text, or null when it is longer than `maxBytes`.
 * A declared `Content-Length` over the limit is refused before anything is read (compressed
 * sizes are smaller than the text, so this never refuses a body that would fit). Otherwise the
 * body is read chunk by chunk and the download is cancelled the moment the limit is passed.
 */
export async function readCapped(response: Response, maxBytes: number): Promise<string | null> {
  const declared = Number(response.headers.get('content-length') ?? Number.NaN);
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => {});
    return null;
  }
  if (!response.body) return '';

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    // `stream: true` keeps a character split between two chunks whole.
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}
