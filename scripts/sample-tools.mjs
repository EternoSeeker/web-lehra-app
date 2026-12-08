// Audio helpers shared by the sample build scripts.

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeSeamlessLoop } from '../src/audio/samples/seamlessLoop.ts';

export const RATE = 48000;
const BITRATE = '112k';
/** Audio repeated either side of the loop points, so MP3 decoder offsets do not matter. */
const MARGIN = 0.1;

function ffmpeg(args, input) {
  const r = spawnSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.error?.message ?? r.stderr}`);
  return r.stdout;
}

/** Mono samples: a mix of the channels, or only `channel` (0 is the left). */
export function decode(url, channel) {
  const mono = channel === undefined ? ['-ac', '1'] : ['-af', `pan=mono|c0=c${channel}`];
  const out = ffmpeg(['-i', fileURLToPath(url), '-f', 'f32le', ...mono, '-ar', String(RATE), '-']);
  return new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.length));
}

export function encode(data, url) {
  const input = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const format = ['-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-i', '-'];
  ffmpeg([...format, '-c:a', 'libmp3lame', '-b:a', BITRATE, '-y', fileURLToPath(url)], input);
}

export const HOP = Math.round(RATE * 0.001);

/** RMS every millisecond, over a window centred on that instant. */
export function envelope(x, window) {
  const sum = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) sum[i + 1] = sum[i] + x[i] * x[i];
  return Float64Array.from({ length: Math.floor(x.length / HOP) }, (_, f) => {
    const a = Math.max(0, f * HOP - (window >> 1));
    const b = Math.min(x.length, f * HOP + (window >> 1));
    return Math.sqrt(Math.max(0, sum[b] - sum[a]) / (b - a));
  });
}

export function mean(x, from, to) {
  const a = Math.max(0, from);
  const b = Math.min(x.length, to);
  let s = 0;
  for (let i = a; i < b; i++) s += x[i];
  return s / Math.max(1, b - a);
}

export const median = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const ms = (seconds) => Math.round(seconds * 1000); // envelope frames

/** Attack, then a loop region with MARGIN of identical audio around both loop points. */
export function loopSample(y, loopOptions, leadSeconds) {
  const lead = Math.round(leadSeconds * RATE);
  const fade = Math.round(loopOptions.fadeSeconds * RATE);
  const margin = Math.round(MARGIN * RATE);
  const [loop] = makeSeamlessLoop([y.subarray(lead)], RATE, loopOptions);
  const parts = [y.subarray(0, lead + fade), loop.subarray(fade), loop.subarray(0, fade), loop.subarray(fade, fade + 2 * margin)];
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  const start = lead + fade + margin;
  return { out, start, end: start + loop.length };
}

export function magnitude(x, hz) {
  const w = (2 * Math.PI * hz) / RATE;
  const c = 2 * Math.cos(w);
  const n = x.length;
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    const s0 = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)) + c * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2));
}

/** How far the recorded pitch is from equal temperament (A = 440 Hz), in cents. */
export function tuning(x, hz) {
  const search = (h, from, to, step) => {
    let best = { cents: 0, size: -1 };
    for (let cents = from; cents <= to; cents += step) {
      const size = magnitude(x, h * hz * 2 ** (cents / 1200));
      if (size > best.size) best = { cents, size };
    }
    return best;
  };
  // Measured on whichever of the first four harmonics is strongest. The steps
  // must be fine: in a few seconds of sound, each peak is under 1 Hz wide.
  const [h, rough] = [1, 2, 3, 4]
    .map((h) => [h, search(h, -40, 40, 0.25)])
    .sort((a, b) => b[1].size - a[1].size)[0];
  return search(h, rough.cents - 0.25, rough.cents + 0.25, 0.05).cents;
}
