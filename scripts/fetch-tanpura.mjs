// Downloads the ragajunglism.org tanpura recordings used by the dev server.
//
// LOCAL TESTING ONLY. No licence was found for these recordings, so they are
// saved to local-files/local-audio/ (git-ignored, and not part of `npm run build`). Do not
// commit, deploy or ship them.
//
// Usage: npm run tanpura:fetch            (all 17 files, about 1 GB)
//        npm run tanpura:fetch -- a c     (only files whose key starts so)

import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(
  await readFile(new URL('src/audio/samples/tanpuraRecordings.json', root), 'utf8'),
);
const outDir = new URL(`${manifest.localDir}/`, root);
await mkdir(outDir, { recursive: true });

const wanted = process.argv.slice(2).map((s) => s.toLowerCase());
const files = Object.values(manifest.sets)
  .flat()
  .filter((r) => wanted.length === 0 || wanted.includes(r.key.toLowerCase()));

let failed = 0;
for (const [i, r] of files.entries()) {
  const url = `${manifest.sourceBase}/${r.path}`;
  const target = new URL(r.file, outDir);
  const label = `[${i + 1}/${files.length}] ${r.file}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const size = Number(res.headers.get('content-length'));
    const have = await stat(target).then((s) => s.size, () => -1);
    if (size > 0 && have === size) {
      await res.body.cancel();
      console.log(`${label}: already downloaded`);
      continue;
    }
    console.log(`${label}: downloading ${(size / 1e6).toFixed(0)} MB`);
    const part = new URL(`${r.file}.part`, outDir);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(part));
    if (size > 0 && (await stat(part)).size !== size) {
      await rm(part);
      throw new Error('incomplete download');
    }
    await rename(part, target);
  } catch (err) {
    failed++;
    console.error(`${label}: failed (${err.message}). Run again to retry.`);
  }
}
if (failed) process.exitCode = 1;
