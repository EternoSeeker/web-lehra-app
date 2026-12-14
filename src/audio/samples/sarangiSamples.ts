/**
 * The sarangi's recordings, built by `scripts/sarangi/build.py`: a long steady note
 * for every swara, and real slides for every step from one swara to the next that a
 * lehra plays. All are stored with Sa at D♯ and retuned by playback speed.
 */
import manifest from './sarangi.json';

export interface SarangiNote {
  /** Semitones from Sa. */
  n: number;
  file: string;
  seconds: number;
  loopStart: number;
  loopEnd: number;
}

export interface Glide {
  from: number;
  to: number;
  file: string;
  seconds: number;
  /** Where the middle of the slide is. It falls on the beat. */
  at: number;
  /** How long the slide takes to get there, and from there to the new note. */
  before: number;
  after: number;
}

export const SARANGI_DIR = manifest.dir;
/** Sa of the recordings. */
export const SARANGI_SA = 311.127;
export const SARANGI_NOTES: SarangiNote[] = manifest.notes;
export const GLIDES: Glide[] = manifest.glides;
/** How much the sarangi's body adds at each frequency, in dB. */
export const BODY: { hz: number[]; db: number[] } = manifest.body;

const byStep = new Map<string, Glide[]>();
for (const g of GLIDES) {
  const key = `${g.from},${g.to}`;
  byStep.set(key, [...(byStep.get(key) ?? []), g]);
}

export function glidesFor(from: number, to: number): Glide[] {
  return byStep.get(`${from},${to}`) ?? [];
}

export function steadyNote(n: number): SarangiNote | undefined {
  return SARANGI_NOTES.find((note) => note.n === n);
}

/** Every file a melody needs. `notes` are its swaras in order, as semitones from Sa; it repeats. */
export function sarangiFiles(notes: number[]): string[] {
  const files = new Set<string>();
  notes.forEach((n, i) => {
    const next = notes[(i + 1) % notes.length];
    for (const g of [...glidesFor(n, next), ...glidesFor(n, n)]) files.add(g.file);
    const steady = steadyNote(n);
    if (steady) files.add(steady.file);
  });
  return [...files].map((file) => `${SARANGI_DIR}/${file}`);
}

/** Most of a note's length that a slide into or out of it may take. */
const SLIDE_SHARE = 0.35;

/**
 * Which recording of a step to play between notes lasting `previous` and `next`
 * seconds. Those that fit take turns, so that a long riyaz does not repeat one take;
 * when none fits, the quickest is used. `rate` is the playback speed.
 */
export function pickGlide(options: Glide[], previous: number, next: number, rate: number, turn: number): Glide | undefined {
  const fits = options.filter((g) => g.before / rate <= SLIDE_SHARE * previous && g.after / rate <= SLIDE_SHARE * next);
  if (fits.length) return fits[turn % fits.length];
  return options.reduce<Glide | undefined>(
    (best, g) => (!best || g.before + g.after < best.before + best.after ? g : best),
    undefined,
  );
}

/** Steady old note kept in front of a slide, so that the join is made while nothing moves. */
const LEAD = 0.09;

/**
 * Seconds before the beat at which a slide's recording starts. Never more than
 * about half the previous note, so a quick run still sounds every note.
 */
export function leadIn(g: Glide, previous: number, rate: number): number {
  const steady = Math.min(LEAD, g.at - g.before);
  return Math.min((g.before + steady) / rate, 0.45 * previous);
}

/** The body's effect at a frequency, in dB. */
export function bodyAt(hz: number): number {
  const { hz: f, db } = BODY;
  if (hz <= f[0]) return db[0];
  const i = f.findIndex((x) => x >= hz);
  if (i < 0) return db[db.length - 1];
  const k = Math.log(hz / f[i - 1]) / Math.log(f[i] / f[i - 1]);
  return db[i - 1] + k * (db[i] - db[i - 1]);
}

const BODY_TAPS = 255;

/**
 * Playing a recording faster also moves the instrument's body up, which is what
 * makes a raised note sound sped up. This filter puts the body back where it was.
 */
export function bodyFilter(rate: number, sampleRate: number): Float32Array<ArrayBuffer> {
  const bins = 256;
  const gain = Float64Array.from({ length: bins + 1 }, (_, b) => {
    const hz = Math.max(1, (b * sampleRate) / (2 * bins));
    const db = Math.min(9, Math.max(-9, bodyAt(hz) - bodyAt(hz / rate)));
    return 10 ** (db / 20);
  });
  const out = new Float32Array(BODY_TAPS);
  const mid = (BODY_TAPS - 1) / 2;
  for (let i = 0; i < BODY_TAPS; i++) {
    let sum = gain[0] + gain[bins] * Math.cos(Math.PI * (i - mid));
    for (let b = 1; b < bins; b++) sum += 2 * gain[b] * Math.cos((Math.PI * b * (i - mid)) / bins);
    out[i] = (sum / (2 * bins)) * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 1)) / (BODY_TAPS + 1)));
  }
  return out;
}

/**
 * How many samples to skip at the start of `next` so that it carries on in step
 * with `ref` (from `refAt`). At most one cycle of the note, so 2 to 4 ms.
 */
export function inStep(ref: Float32Array, refAt: number, next: Float32Array, nextAt: number, cycle: number, window: number): number {
  let best = 0;
  let bestScore = -Infinity;
  const count = Math.min(window, ref.length - refAt, next.length - nextAt - Math.ceil(cycle));
  for (let skip = 0; skip < cycle; skip++) {
    let cross = 0;
    let power = 1e-9;
    for (let i = 0; i < count; i += 3) {
      const y = next[nextAt + skip + i];
      cross += ref[refAt + i] * y;
      power += y * y;
    }
    const score = cross / Math.sqrt(power);
    if (score > bestScore) {
      bestScore = score;
      best = skip;
    }
  }
  return best;
}

/** LAME and the decoder together add 1105 samples at the recordings' 48 kHz. */
const MP3_DELAY = 1105 / 48000;

/**
 * Seconds of silence an MP3 decoder left in front. Most remove the encoder's
 * padding; the recordings begin at full level, so one that did not is easy to tell.
 */
export function decoderDelay(data: Float32Array, sampleRate: number): number {
  const first = data.findIndex((v) => Math.abs(v) > 0.02);
  return first > 0.015 * sampleRate ? MP3_DELAY : 0;
}

type Samples = Float32Array<ArrayBuffer>;

/**
 * The sarangi's many sympathetic strings (tarab), tuned to Sa and the swaras, as a
 * stereo impulse response: every note leaves a faint shimmer behind it.
 */
export function tarabImpulse(sampleRate: number, saHz: number, seconds = 2): [Samples, Samples] {
  let s = 11;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const length = Math.round(sampleRate * seconds);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const chromatic = Array.from({ length: 13 }, (_, i) => i);
  for (const n of [...chromatic, 0, 2, 4, 5, 7, 9, 10, 11, 12, 12, 14, 16, 17, 19, -5, 0, -12]) {
    const hz = saHz * 2 ** ((n + (rand() - 0.5) * 0.06) / 12);
    const period = sampleRate / hz;
    const loss = 10 ** (-3 / (hz * 2.6 * (0.7 + 0.5 * rand())));
    const delay = Math.floor(period);
    const part = period - delay;
    const line = new Float32Array(length);
    line[0] = 1 - loss;
    const pan = 0.3 + 0.4 * rand();
    const toLeft = Math.cos((pan * Math.PI) / 2);
    const toRight = Math.sin((pan * Math.PI) / 2);
    for (let i = 0; i < length; i++) {
      if (i > delay + 1) {
        // A string's own decay: round the loop once a cycle, losing a little treble
        const a = line[i - delay];
        const b = line[i - delay - 1];
        const c = line[i - delay - 2] ?? 0;
        const x = (1 - part) * a + part * b;
        line[i] += loss * (0.9 * x + 0.1 * ((1 - part) * b + part * c));
      }
      const fade = i > length * 0.8 ? (length - i) / (length * 0.2) : 1;
      left[i] += line[i] * toLeft * fade;
      right[i] += line[i] * toRight * fade;
    }
  }
  return [left, right];
}
