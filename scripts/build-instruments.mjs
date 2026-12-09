// Builds the violin, sitar, flute and piano samples in public/samples/ and their
// manifest. All sources are Creative Commons 0.
//
//   violin, flute: VSCO 2 Community Edition by Versilian Studios
//     https://github.com/sgossner/VSCO-2-CE
//   sitar: contributed by Dr. Narayan Bhagawan Raikar to the Discord SFZ GM Bank
//     https://github.com/sfzinstruments/Discord-SFZ-GM-Bank
//   piano: Steinway B grand from the Versilian Community Sample Library
//     https://github.com/sgossner/VCSL
//
// The originals are downloaded to local-files/local-audio/instruments/ (git-ignored). Violin
// and flute get a seamless loop; sitar and piano notes die away and play once.
//
// Usage: npm run instruments:build     (needs ffmpeg on the PATH)

import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import {
  clamp, decode, encode, envelope, HOP, loopSample, magnitude, mean, median, ms, RATE,
} from './sample-tools.mjs';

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
const vsco = (path) => github('sgossner/VSCO-2-CE', '440300901dfe9275fd84e0b7763af1f8443ae62e', path);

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
  violin: {
    source: 'https://github.com/sgossner/VSCO-2-CE',
    credit: 'Solo violin from VSCO 2 Community Edition by Versilian Studios',
    // Wide enough to take in several turns of the vibrato.
    loop: { minSeconds: 2.5, maxSeconds: 5, fadeSeconds: 0.35, matchSeconds: 1.5 },
    onset: 0.45,
    // The two microphones are far enough apart that mixing them cancels
    // overtones and thins the tone, so only the left one is used.
    channel: 0,
    // Lehra notes are short: tune by the start, which is what is mostly heard.
    tuneStartSeconds: 1,
    // The C5 recording is left out: it is close to a pure tone. E5 takes over
    // lower than it otherwise would, so C5 and C♯5 are played from it.
    from: { E5: 71.5 },
    sources: Object.fromEntries(
      ['G3', 'A3', 'C4', 'E4', 'G4', 'A4', 'E5', 'G5', 'A5', 'C6'].map((n) => [
        midiOf(n),
        vsco(`Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_${n}_f.wav`),
      ]),
    ),
  },
  sitar: {
    source: 'https://github.com/sfzinstruments/Discord-SFZ-GM-Bank',
    credit: 'Sitar by Dr. Narayan Bhagawan Raikar, from the Discord SFZ GM Bank',
    loop: null,
    onset: 0.3,
    sources: sitarSources(),
  },
  flute: {
    source: 'https://github.com/sgossner/VSCO-2-CE',
    credit: 'Flute from VSCO 2 Community Edition by Versilian Studios',
    loop: { minSeconds: 2, maxSeconds: 3.5, fadeSeconds: 0.35, matchSeconds: 1.2 },
    onset: 0.45,
    // The file names are an octave below the sound. The louder layer is used.
    sources: Object.fromEntries(
      [['C3_v3'], ['E3_v3'], ['A3_v3'], ['C4_v3'], ['E4_v3'], ['A4_v3'], ['C5_v2']].map(([n]) => [
        midiOf(n.split('_')[0]) + 12,
        vsco(`Woodwinds/Flute/susNV/LDFlute_susNV_${n}_1.wav`),
      ]),
    ),
  },
  piano: {
    source: 'https://github.com/sgossner/VCSL',
    credit: 'Steinway B grand piano from the Versilian Community Sample Library',
    loop: null,
    onset: 0.3,
    // Some notes lose overtones when the microphones are mixed.
    channel: 'auto',
    sources: pianoSources(),
  },
};
/** Seconds before the loop region: the natural start of the note. */
const LEAD = 0.6;
/** Longest plucked note kept. */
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

/** Evens out slow swells of bow or breath, which would otherwise repeat with the loop. */
function even(y) {
  const env = envelope(y, Math.round(0.05 * RATE));
  const level = median(env.subarray(ms(1), ms(5)));
  // Stop before the player lets go.
  let release = env.length - 1;
  while (env[release] < 0.6 * level) release--;
  const out = y.slice(0, release * HOP - Math.round(0.3 * RATE));
  const steady = env.subarray(0, Math.floor(out.length / HOP));
  const gain = Float64Array.from(steady, (_, f) => {
    const slow = mean(steady, Math.max(ms(0.3), f - ms(0.4)), Math.max(ms(0.7), f + ms(0.4)));
    return clamp((level / slow) ** 0.85, 0.6, 1.7);
  });
  for (let i = 0; i < out.length; i++) out[i] *= gain[Math.min(gain.length - 1, Math.floor(i / HOP))];
  return out;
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
    const raw = trim(spec.channel === 'auto' ? decodeUnlessUnlike(file) : decode(file, spec.channel), spec.onset);
    let out;
    let points = {};
    let body;
    if (spec.loop) {
      const looped = loopSample(even(raw), spec.loop, LEAD);
      out = looped.out;
      body = out.subarray(looped.start, looped.end);
      points = { loopStart: seconds(looped.start), loopEnd: seconds(looped.end) };
    } else {
      out = pluck(raw);
      body = out.subarray(0, Math.min(out.length, Math.round(1.5 * RATE)));
    }
    const peak = out.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
    // A plucked note is levelled by its first second, short ones padded with silence.
    const rms = spec.loop ? rmsOf(body) : rmsOf(out.subarray(0, RATE)) * Math.sqrt(Math.min(1, out.length / RATE));
    const scale = Math.min(LEVEL / rms, CEILING / peak);
    const tuned = spec.tuneStartSeconds ? out.subarray(0, spec.tuneStartSeconds * RATE) : body;
    const cents = Number(pitchOffset(tuned, hzOf(midi)).toFixed(1));
    for (let i = 0; i < out.length; i++) out[i] *= scale;

    const mp3 = `${nameOf(midi).replace('#', 's').toLowerCase()}.mp3`;
    const target = new URL(mp3, outDir);
    encode(out, target);
    bytes += (await stat(target)).size;
    const from = spec.from?.[nameOf(midi)];
    samples.push({ midi, file: mp3, cents, ...points, ...(from && { from }) });
    console.log(
      `${name.padEnd(7)}${nameOf(midi).padEnd(4)} ${cents >= 0 ? '+' : ''}${cents} cents  ` +
        (spec.loop ? `loop ${(points.loopEnd - points.loopStart).toFixed(2)} s` : `${seconds(out.length)} s`),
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
