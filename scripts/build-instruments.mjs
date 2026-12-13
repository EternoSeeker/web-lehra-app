// Builds the sitar and piano samples in public/samples/ and their
// manifest. All sources are Creative Commons 0.
//
//   sitar: contributed by Dr. Narayan Bhagawan Raikar to the Discord SFZ GM Bank
//     https://github.com/sfzinstruments/Discord-SFZ-GM-Bank
//   piano: Steinway B grand from the Versilian Community Sample Library
//     https://github.com/sgossner/VCSL
//
// The originals are downloaded to local-files/local-audio/instruments/ (git-ignored). Both
// instruments' notes die away and play once.
//
// Usage: npm run instruments:build     (needs ffmpeg on the PATH)

import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { decode, encode, envelope, HOP, magnitude, ms, RATE } from './sample-tools.mjs';

const root = new URL('../', import.meta.url);
const sourceDir = new URL('local-files/local-audio/instruments/', root);
const manifestUrl = new URL('src/audio/samples/instruments.json', root);

const LEVEL = 0.1; // RMS (-20 dBFS), as for the harmonium
const CEILING = 0.95;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const midiOf = (note) => 12 * (Number(note.slice(-1)) + 1) + NAMES.indexOf(note.slice(0, -1));
const nameOf = (midi) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
const hzOf = (midi) => 440 * 2 ** ((midi - 69) / 12);

const github = (repo, commit, path) =>
  `https://raw.githubusercontent.com/${repo}/${commit}/${path.split('/').map(encodeURIComponent).join('/')}`;

/** Sitar files Str01… are the white keys from C2 upwards. */
const sitarSources = () => {
  const out = {};
  let midi = 36;
  for (let i = 0; i < 26; i++) {
    if (midi >= midiOf('E3')) {
      const file = `Str${String(i + 1).padStart(2, '0')}.flac`;
      out[midi] = github(
        'sfzinstruments/Discord-SFZ-GM-Bank',
        '7a9c478fe331f94f246d33332f0adedb25bbbe27',
        `Discord GM/Melodic/105-Sitar/${file}`,
      );
    }
    midi += [2, 2, 1, 2, 2, 2, 1][i % 7];
  }
  return out;
};

/** The Steinway is recorded every second semitone; these cover E3 to C6. */
const pianoSources = () =>
  Object.fromEntries(
    Array.from({ length: 17 }, (_, i) => midiOf('E3') + 2 * i).map((midi) => [
      midi,
      github(
        'sgossner/VCSL',
        'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e',
        `Chordophones/Zithers/Grand Piano, Steinway B/Sus/JHPiano_Sus_Close_${nameOf(midi)}_vl3_rr1.wav`,
      ),
    ]),
  );

const INSTRUMENTS = {
  sitar: {
    source: 'https://github.com/sfzinstruments/Discord-SFZ-GM-Bank',
    credit: 'Sitar by Dr. Narayan Bhagawan Raikar, from the Discord SFZ GM Bank',
    onset: 0.3,
    sources: sitarSources(),
  },
  piano: {
    source: 'https://github.com/sgossner/VCSL',
    credit: 'Steinway B grand piano from the Versilian Community Sample Library',
    onset: 0.3,
    // Some notes lose overtones when the microphones are mixed.
    channel: 'auto',
    sources: pianoSources(),
  },
};
/** Longest note kept. */
const PLUCK_SECONDS = 4;

async function download(name, midi, url) {
  const dir = new URL(`${name}/`, sourceDir);
  await mkdir(dir, { recursive: true });
  const file = new URL(`${midi}${url.slice(url.lastIndexOf('.'))}`, dir);
  if (await stat(file).then((s) => s.size > 0, () => false)) return file;
  // The large files sometimes drop partway.
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      return file;
    } catch (error) {
      if (attempt === 4) throw new Error(`${name} ${nameOf(midi)}: ${error.message} from ${url}`);
    }
  }
}

/**
 * Mono samples of a stereo recording: the mix, unless the two sides are so
 * unlike that mixing would cancel overtones, and then the left side.
 */
function decodeUnlessUnlike(file) {
  const left = decode(file, 0);
  const right = decode(file, 1);
  const env = envelope(left, Math.round(0.02 * RATE));
  const peak = env.reduce((p, v) => Math.max(p, v), 0);
  const from = env.findIndex((v) => v >= 0.3 * peak) * HOP;
  let ll = 0;
  let rr = 0;
  let lr = 0;
  for (let i = from; i < Math.min(left.length, from + 2 * RATE); i++) {
    ll += left[i] ** 2;
    rr += right[i] ** 2;
    lr += left[i] * right[i];
  }
  return lr / Math.sqrt(ll * rr) < 0.5 ? left : decode(file);
}

/** Starts the recording where the note speaks, so quick phrases stay in time. */
function trim(x, onset) {
  const env = envelope(x, Math.round(0.02 * RATE));
  const early = [...env.subarray(0, ms(3))].sort((a, b) => a - b);
  const steady = early[Math.floor(early.length * 0.9)];
  const start = env.findIndex((v) => v >= onset * steady);
  const y = x.slice(Math.max(0, start * HOP - Math.round(0.008 * RATE)));
  const fade = Math.round(0.008 * RATE);
  for (let i = 0; i < fade; i++) y[i] *= i / fade;
  return y;
}

/** Cuts a plucked note where it has died away. */
function pluck(y) {
  const env = envelope(y, Math.round(0.05 * RATE));
  const peak = env.reduce((p, v) => Math.max(p, v), 0);
  let last = env.length - 1;
  while (env[last] < 0.01 * peak) last--;
  const out = y.slice(0, Math.min((last + 1) * HOP, PLUCK_SECONDS * RATE, y.length));
  const fade = Math.round(0.08 * RATE);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

/**
 * Cents from equal temperament: the centre of the energy around the strongest of
 * the first four harmonics. Vibrato spreads a note into several peaks, so the
 * tallest one alone can be well off the pitch heard.
 */
function pitchOffset(x, hz) {
  let best = { size: -1, cents: 0 };
  for (let h = 1; h <= 4; h++) {
    const grid = [];
    for (let cents = -60; cents <= 60; cents++) grid.push([cents, magnitude(x, h * hz * 2 ** (cents / 1200)) ** 2]);
    const top = Math.max(...grid.map(([, p]) => p));
    if (top <= best.size) continue;
    const strong = grid.filter(([, p]) => p > 0.1 * top);
    const total = strong.reduce((s, [, p]) => s + p, 0);
    best = { size: top, cents: strong.reduce((s, [c, p]) => s + c * p, 0) / total };
  }
  return best.cents;
}

const rmsOf = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const seconds = (n) => Number((n / RATE).toFixed(6));
const manifest = {};

for (const [name, spec] of Object.entries(INSTRUMENTS)) {
  const outDir = new URL(`public/samples/${name}/`, root);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const samples = [];
  let bytes = 0;
  for (const [key, url] of Object.entries(spec.sources)) {
    const midi = Number(key);
    const file = await download(name, midi, url);
    const raw = trim(spec.channel === 'auto' ? decodeUnlessUnlike(file) : decode(file), spec.onset);
    const out = pluck(raw);
    const body = out.subarray(0, Math.min(out.length, Math.round(1.5 * RATE)));
    const peak = out.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
    // A note is levelled by its first second, short ones padded with silence.
    const rms = rmsOf(out.subarray(0, RATE)) * Math.sqrt(Math.min(1, out.length / RATE));
    const scale = Math.min(LEVEL / rms, CEILING / peak);
    const cents = Number(pitchOffset(body, hzOf(midi)).toFixed(1));
    for (let i = 0; i < out.length; i++) out[i] *= scale;

    const mp3 = `${nameOf(midi).replace('#', 's').toLowerCase()}.mp3`;
    const target = new URL(mp3, outDir);
    encode(out, target);
    bytes += (await stat(target)).size;
    samples.push({ midi, file: mp3, cents });
    console.log(
      `${name.padEnd(7)}${nameOf(midi).padEnd(4)} ${cents >= 0 ? '+' : ''}${cents} cents  ${seconds(out.length)} s`,
    );
  }
  manifest[name] = { source: spec.source, license: 'CC0-1.0', dir: `samples/${name}`, samples };
  await writeFile(
    new URL('LICENSE.txt', outDir),
    `${spec.credit}.
Creative Commons 0 (public domain dedication)
https://creativecommons.org/publicdomain/zero/1.0/

Source: ${spec.source}

Processed for this app by scripts/build-instruments.mjs.
`,
  );
  console.log(`${name}: ${samples.length} samples, ${(bytes / 1e6).toFixed(2)} MB`);
}

const lines = Object.entries(manifest).map(([name, { samples, ...rest }]) => {
  const head = JSON.stringify({ ...rest, samples: [] }).slice(1, -3);
  return `  "${name}": {${head}[\n${samples.map((s) => `    ${JSON.stringify(s)}`).join(',\n')}\n  ]}`;
});
await writeFile(manifestUrl, `{\n${lines.join(',\n')}\n}\n`);
