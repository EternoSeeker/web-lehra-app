/**
 * Cuts a loop out of a longer drone recording. The loop length is chosen so the
 * pluck pattern at the end lines up with the pattern at the start, then the
 * seam is crossfaded. Pure functions on raw samples, so they can be unit tested.
 */
export interface LoopOptions {
  minSeconds: number;
  maxSeconds: number;
  fadeSeconds: number;
  /** How much of the loudness pattern is compared when choosing the length. */
  matchSeconds: number;
}

export const DEFAULT_LOOP: LoopOptions = { minSeconds: 60, maxSeconds: 90, fadeSeconds: 2, matchSeconds: 8 };

const HOP_SECONDS = 0.01;
const REFINE_SECONDS = 0.015;
const WAVE_SECONDS = 0.5;
/** Loop lengths whose loudness pattern scores within TOLERANCE of the best. */
const CANDIDATES = 6;
const TOLERANCE = 0.1;

/** Pearson correlation of `x[0..n)` with `x[lag..lag+n)`. */
function correlation(x: ArrayLike<number>, lag: number, n: number): number {
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) {
    ma += x[i];
    mb += x[lag + i];
  }
  ma /= n;
  mb /= n;
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i] - ma;
    const b = x[lag + i] - mb;
    ab += a * b;
    aa += a * a;
    bb += b * b;
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

/** Loop length in samples that best repeats the opening of `mono`. */
export function findLoopLength(mono: Float32Array, sampleRate: number, o: LoopOptions): number {
  const hop = Math.max(1, Math.round(HOP_SECONDS * sampleRate));
  const env = new Float32Array(Math.floor(mono.length / hop));
  for (let f = 0; f < env.length; f++) {
    let s = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) s += mono[i] * mono[i];
    env[f] = Math.sqrt(s / hop);
  }
  const window = Math.round((o.matchSeconds * sampleRate) / hop);
  const lo = Math.ceil((o.minSeconds * sampleRate) / hop);
  const hi = Math.min(Math.floor((o.maxSeconds * sampleRate) / hop), env.length - window);
  if (hi < lo) throw new Error('Recording is too short to loop');

  const scores = new Float32Array(hi - lo + 1);
  for (let lag = lo; lag <= hi; lag++) scores[lag - lo] = correlation(env, lag, window);
  // The strongest few matches, at least half a second apart.
  const apart = Math.round((0.5 * sampleRate) / hop);
  const candidates: number[] = [];
  for (const i of [...scores.keys()].sort((a, b) => scores[b] - scores[a])) {
    if (candidates.every((c) => Math.abs(c - lo - i) >= apart)) candidates.push(lo + i);
    if (candidates.length === CANDIDATES || scores[i] < scores[candidates[0] - lo] - TOLERANCE) break;
  }

  // Refine each to the sample, so the two sides of the crossfade are in phase.
  const reach = Math.round(REFINE_SECONDS * sampleRate);
  const wave = Math.round(WAVE_SECONDS * sampleRate);
  const minLag = Math.ceil(o.minSeconds * sampleRate);
  const maxLag = Math.min(Math.floor(o.maxSeconds * sampleRate), mono.length - wave);
  let length = Math.min(maxLag, Math.max(minLag, candidates[0] * hop));
  let best = -Infinity;
  for (const candidate of candidates) {
    const centre = candidate * hop;
    for (let lag = Math.max(minLag, centre - reach); lag <= Math.min(maxLag, centre + reach); lag++) {
      const c = correlation(mono, lag, wave);
      if (c > best) {
        best = c;
        length = lag;
      }
    }
  }
  return length;
}

/** Returns new channel data that can be played with `loop = true`. */
export function makeSeamlessLoop(
  channels: Float32Array[],
  sampleRate: number,
  o: LoopOptions = DEFAULT_LOOP,
): Float32Array<ArrayBuffer>[] {
  const total = channels[0].length;
  const mono = new Float32Array(total);
  for (const ch of channels) for (let i = 0; i < total; i++) mono[i] += ch[i] / channels.length;

  const fade = Math.round(o.fadeSeconds * sampleRate);
  const searchable = { ...o, maxSeconds: Math.min(o.maxSeconds, total / sampleRate - o.fadeSeconds) };
  const length = findLoopLength(mono, sampleRate, searchable);

  return channels.map((ch) => {
    const r = Math.max(-0.5, correlation(ch, length, fade));
    const out = new Float32Array(length);
    out.set(ch.subarray(0, length));
    // The start of the loop fades in over what would have followed its end.
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      const tail = Math.cos((t * Math.PI) / 2);
      const head = Math.sin((t * Math.PI) / 2);
      // Keeps loudness level whether the two sides are alike or unrelated.
      const norm = Math.sqrt(tail * tail + head * head + 2 * tail * head * r);
      out[i] = (tail * ch[length + i] + head * ch[i]) / norm;
    }
    return out;
  });
}
