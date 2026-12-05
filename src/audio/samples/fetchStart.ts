/**
 * Downloads only the first `limit` bytes of a large file. It asks for that range;
 * some browsers first check cross-site range requests with the server, and if
 * that is refused, it makes a plain request and stops reading at the limit.
 */
export async function fetchStart(
  url: string,
  limit: number,
  init: RequestInit = {},
  doFetch: typeof fetch = fetch,
): Promise<ArrayBuffer> {
  const res = await doFetch(url, { ...init, headers: { Range: `bytes=0-${limit - 1}` } }).catch(() =>
    doFetch(url, init),
  );
  // The dev server answers a missing file with the app's HTML page.
  if (!res.ok || !res.body || res.headers.get('content-type')?.includes('text/html')) {
    throw new Error(`could not read ${url} (HTTP ${res.status})`);
  }
  const reader = res.body.getReader();
  const out = new Uint8Array(limit);
  let length = 0;
  while (length < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    const part = value.subarray(0, limit - length);
    out.set(part, length);
    length += part.length;
  }
  void reader.cancel().catch(() => {});
  return out.buffer.slice(0, length);
}
