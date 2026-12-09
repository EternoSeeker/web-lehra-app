// Builds the harmonium samples in public/samples/harmonium/ and their manifest.
//
// Source: "Harmonium" pack by cabled_mess on freesound.org (39 keys, C2 to D5),
// cut from donyaquick's recording. Both are Creative Commons 0.
//   https://freesound.org/people/cabled_mess/packs/29512/
//   https://freesound.org/people/donyaquick/sounds/330410/
//
// The public MP3 previews are downloaded to local-files/local-audio/harmonium/ (git-ignored).
// For better quality, download the pack while logged in to Freesound and unzip
// the WAV files into the same folder; they are used in preference.
//
// Each key is trimmed so it speaks at once, evened out, pitched exactly (the
// correction is stored, and applied as playback speed) and given a seamless loop.
//
// Usage: npm run harmonium:build     (needs ffmpeg on the PATH)

import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { clamp, decode, encode, envelope, HOP, loopSample, mean, median, ms, RATE, tuning } from './sample-tools.mjs';

const root = new URL('../', import.meta.url);
const sourceDir = new URL('local-files/local-audio/harmonium/', root);
const outDir = new URL('public/samples/harmonium/', root);
const manifestUrl = new URL('src/audio/samples/harmonium.json', root);

const LEVEL = 0.1; // RMS of every loop (-20 dBFS)
const CEILING = 0.95;
/** Seconds before the loop region: the natural start of the note. */
const LEAD = 0.6;
const LOOP = { minSeconds: 2, maxSeconds: 3.5, fadeSeconds: 0.35, matchSeconds: 1.2 };
/** Notes above the top key are made from this one, which wavers least. */
const EXTEND_MIDI = 73;

/** Freesound sound id of each key. */
const IDS = {
  C2: 523871, 'C#2': 523859, D2: 523865, 'D#2': 523875, E2: 523869, F2: 523883,
  'F#2': 523868, G2: 523889, 'G#2': 523884, A2: 523851, 'A#2': 523854, B2: 523856,
  C3: 523878, 'C#3': 523874, D3: 523866, 'D#3': 523880, E3: 523870, F3: 523882,
  'F#3': 523861, G3: 523888, 'G#3': 523887, A3: 523858, 'A#3': 523853, B3: 523855,
  C4: 523877, 'C#4': 523873, D4: 523863, 'D#4': 523879, E4: 523867, F4: 523885,
  'F#4': 523862, G4: 523881, 'G#4': 523886, A4: 523857, 'A#4': 523852, B4: 523860,
  C5: 523876, 'C#5': 523872, D5: 523864,
};
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const midiOf = (note) => 12 * (Number(note.slice(-1)) + 1) + NAMES.indexOf(note.slice(0, -1));
const hzOf = (midi) => 440 * 2 ** ((midi - 69) / 12);

async function sourceFile(note, id) {
  const files = await readdir(sourceDir);
  const wav = files.find((f) => f.startsWith(`${id}__`) && f.toLowerCase().endsWith('.wav'));
  if (wav) return new URL(encodeURIComponent(wav), sourceDir);
  const preview = new URL(`${id}.mp3`, sourceDir);
  if (await stat(preview).then((s) => s.size > 0, () => false)) return preview;
  const url = `https://cdn.freesound.org/previews/${String(id).slice(0, 3)}/${id}_5450487-hq.mp3`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${note}: HTTP ${res.status} from ${url}`);
  await writeFile(preview, Buffer.from(await res.arrayBuffer()));
  return preview;
}

/**
 * Starts the recording where the reed begins to speak, brings it to full
 * strength within a few hundredths of a second (the recordings take 0.1 to
 * 0.2 s, too slow for a quick lehra) and evens out slow bellows swells. Faster
 * beating between reeds is left alone.
 */
function shape(x, hz) {
  const env = envelope(x, Math.max(Math.round(RATE * 0.02), Math.round((2 * RATE) / hz)));
  const level = median(env.subarray(ms(1), ms(5)));
  const onset = env.findIndex((v) => v >= 0.2 * level);
  let release = env.length - 1;
  while (env[release] < 0.5 * level) release--;

  const first = Math.max(0, onset - 5) * HOP;
  const y = x.slice(first, release * HOP - Math.round(0.3 * RATE));
  const e = env.subarray(first / HOP);
  const steady = e.subarray(0, Math.floor(y.length / HOP));

  const gain = Float64Array.from(steady, (v, f) => {
    const slow = mean(steady, Math.max(ms(0.3), f - ms(0.4)), Math.max(ms(0.7), f + ms(0.4)));
    const drift = clamp((level / slow) ** 0.85, 0.6, 1.7);
    const t = f / 1000;
    if (t >= 0.35) return drift;
    const want = level * Math.min(1, 0.4 + (0.6 * t) / 0.035);
    const boost = clamp(want / (v * drift), 1, 2.5);
    return drift * (1 + (boost - 1) * clamp((0.35 - t) / 0.1, 0, 1));
  });
  const smooth = Float64Array.from(gain, (_, f) => mean(gain, f - 7, f + 8));

  const fadeIn = Math.round(0.006 * RATE);
  for (let i = 0; i < y.length; i++) {
    const f = Math.min(smooth.length - 2, Math.floor(i / HOP));
    const k = Math.min(1, i / HOP - f);
    y[i] *= (smooth[f] + k * (smooth[f + 1] - smooth[f])) * Math.min(1, i / fadeIn);
  }
  return y;
}

await mkdir(sourceDir, { recursive: true });
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const samples = [];
let bytes = 0;
for (const [note, id] of Object.entries(IDS).sort((a, b) => midiOf(a[0]) - midiOf(b[0]))) {
  const midi = midiOf(note);
  const source = await sourceFile(note, id);
  const { out, start, end } = loopSample(shape(decode(source), hzOf(midi)), LOOP, LEAD);
  const body = out.subarray(start, end);
  const rms = Math.sqrt(body.reduce((s, v) => s + v * v, 0) / body.length);
  const peak = out.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  const scale = Math.min(LEVEL / rms, CEILING / peak);
  for (let i = 0; i < out.length; i++) out[i] *= scale;

  const file = `${note.replace('#', 's').toLowerCase()}.mp3`;
  const target = new URL(file, outDir);
  encode(out, target);
  bytes += (await stat(target)).size;
  const seconds = (n) => Number((n / RATE).toFixed(6));
  const cents = Number(tuning(body, hzOf(midi)).toFixed(1));
  samples.push({ midi, file, cents, loopStart: seconds(start), loopEnd: seconds(end) });
  console.log(
    `${note.padEnd(4)} ${source.pathname.endsWith('.mp3') ? 'preview' : 'wav'}  ` +
      `${cents >= 0 ? '+' : ''}${cents} cents  loop ${seconds(end - start).toFixed(2)} s  ` +
      `level ${(20 * Math.log10(rms * scale)).toFixed(1)} dB`,
  );
}

const manifest = {
  source: 'https://freesound.org/people/cabled_mess/packs/29512/',
  license: 'CC0-1.0',
  dir: 'samples/harmonium',
  extendMidi: EXTEND_MIDI,
  samples,
};
const lines = samples.map((s) => `    ${JSON.stringify(s)}`).join(',\n');
await writeFile(
  manifestUrl,
  `${JSON.stringify({ ...manifest, samples: [] }, null, 2).replace('"samples": []', `"samples": [\n${lines}\n  ]`)}\n`,
);
await writeFile(
  new URL('LICENSE.txt', outDir),
  `Harmonium samples, Creative Commons 0 (public domain dedication)
https://creativecommons.org/publicdomain/zero/1.0/

Cut by cabled_mess: ${manifest.source}
from a recording by donyaquick, made in the Euterpea Studio, Department of
Computer Science, Yale University: https://freesound.org/people/donyaquick/sounds/330410/

Processed for this app by scripts/build-harmonium.mjs.
`,
);
console.log(`${samples.length} samples, ${(bytes / 1e6).toFixed(2)} MB`);
