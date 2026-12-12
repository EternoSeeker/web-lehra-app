// Builds the tabla strokes in public/samples/tabla/ and their manifest from
// recordings by mmiron on Freesound (Creative Commons 0). One drum set; the
// dayan (right drum) is tuned just above C♯.
//
// The public MP3 previews are downloaded to local-files/local-audio/tabla/
// (git-ignored). Each stroke is cut to start where it is struck, so it lands on
// the beat, and ends where it has died away.
//
// Usage: npm run tabla:build     (needs ffmpeg on the PATH)

import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { decode, encode, envelope, HOP, RATE } from './sample-tools.mjs';

const root = new URL('../', import.meta.url);
const sourceDir = new URL('local-files/local-audio/tabla/', root);
const outDir = new URL('public/samples/tabla/', root);
const manifestUrl = new URL('src/audio/samples/tabla.json', root);

const SOURCE = 'https://freesound.org/people/mmiron/packs/8162/';
/** The dayan's Sa as recorded, measured on the overtones of na and tas. */
const DAYAN_HZ = 279.4;
const PEAK = 0.95;

/**
 * Stroke name → Freesound id, the drum it is on and its level in the mix. The
 * dayan strokes come from the pack above, apart from tun and te; the pack has no
 * ringing bayan stroke, so ghe and ge are others by the same recordist.
 */
const STROKES = {
  na: { id: 130421, drum: 'dayan', gain: 0.55 },
  tin: { id: 130430, drum: 'dayan', gain: 0.55 }, // "tas_3"
  tun: { id: 130416, drum: 'dayan', gain: 0.55 },
  te: { id: 130415, drum: 'dayan', gain: 0.5 }, // "te_middlefinger"
  re: { id: 130427, drum: 'dayan', gain: 0.4 },
  ta: { id: 130429, drum: 'dayan', gain: 0.45 }, // "te", closing TiRaKiTa
  ghe: { id: 130405, drum: 'bayan', gain: 0.8 }, // "ghe_2"
  ge: { id: 130408, drum: 'bayan', gain: 0.55 }, // "ghe_7", the lighter one in DhaGe
  ke: { id: 130413, drum: 'bayan', gain: 0.4 },
  kat: { id: 130423, drum: 'bayan', gain: 0.6 }, // "ke_3"
};

async function download(id) {
  const file = new URL(`${id}.mp3`, sourceDir);
  if (await stat(file).then((s) => s.size > 0, () => false)) return file;
  // 1565498 is mmiron's Freesound user number, part of every preview address.
  const url = `https://cdn.freesound.org/previews/${String(id).slice(0, 3)}/${id}_1565498-hq.mp3`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/** From the strike to where the sound has died away, at full level. */
function cut(x) {
  const peak = x.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  const onset = x.findIndex((v) => Math.abs(v) > 0.1 * peak);
  const env = envelope(x, Math.round(0.02 * RATE));
  const loudest = env.reduce((p, v) => Math.max(p, v), 0);
  let last = env.length - 1;
  while (env[last] < 0.005 * loudest) last--;
  const out = x.slice(Math.max(0, onset - Math.round(0.001 * RATE)), Math.min(x.length, (last + 1) * HOP));
  const fadeIn = Math.round(0.0005 * RATE);
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn;
  const fadeOut = Math.min(out.length, Math.round(0.02 * RATE));
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i] *= i / fadeOut;
  for (let i = 0; i < out.length; i++) out[i] *= PEAK / peak;
  return out;
}

await mkdir(sourceDir, { recursive: true });
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const strokes = [];
let bytes = 0;
for (const [name, { id, drum, gain }] of Object.entries(STROKES)) {
  const out = cut(decode(await download(id)));
  const file = `${name}.mp3`;
  encode(out, new URL(file, outDir));
  bytes += (await stat(new URL(file, outDir))).size;
  strokes.push(`    "${name}": ${JSON.stringify({ file, drum, gain })}`);
  console.log(`${name.padEnd(5)}${(out.length / RATE).toFixed(2)} s`);
}

await writeFile(
  manifestUrl,
  `{
  "source": "${SOURCE}",
  "license": "CC0-1.0",
  "dir": "samples/tabla",
  "dayanHz": ${DAYAN_HZ},
  "strokes": {
${strokes.join(',\n')}
  }
}
`,
);
await writeFile(
  new URL('LICENSE.txt', outDir),
  `Tabla strokes recorded by mmiron, from Freesound.
Creative Commons 0 (public domain dedication)
https://creativecommons.org/publicdomain/zero/1.0/

Source: ${SOURCE}
and the same user's sounds ${Object.values(STROKES).map((s) => s.id).join(', ')}
(https://freesound.org/s/<number>/).

Processed for this app by scripts/build-tabla.mjs.
`,
);
console.log(`${strokes.length} strokes, ${(bytes / 1e3).toFixed(0)} kB`);
