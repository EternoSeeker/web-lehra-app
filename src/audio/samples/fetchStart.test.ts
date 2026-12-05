import { describe, expect, it } from 'vitest';
import { fetchStart } from './fetchStart';

const audio = () =>
  new Response(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), { headers: { 'content-type': 'audio/mpeg' } });

describe('fetchStart', () => {
  it('stops at the limit even if the whole file is sent', async () => {
    const data = await fetchStart('x', 5, {}, async () => audio());
    expect([...new Uint8Array(data)]).toEqual([1, 2, 3, 4, 5]);
  });

  it('returns a short file as it is', async () => {
    expect((await fetchStart('x', 100, {}, async () => audio())).byteLength).toBe(8);
  });

  it('retries without the Range header when that request is refused', async () => {
    const ranged: boolean[] = [];
    const data = await fetchStart('x', 3, {}, async (_url, init) => {
      const hasRange = !!(init?.headers as Record<string, string> | undefined)?.Range;
      ranged.push(hasRange);
      if (hasRange) throw new TypeError('Failed to fetch');
      return audio();
    });
    expect(ranged).toEqual([true, false]);
    expect(data.byteLength).toBe(3);
  });

  it('rejects errors and the HTML page sent for a missing file', async () => {
    await expect(fetchStart('x', 3, {}, async () => new Response('no', { status: 404 }))).rejects.toThrow('404');
    const page = new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
    await expect(fetchStart('x', 3, {}, async () => page)).rejects.toThrow();
  });
});
