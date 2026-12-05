import { describe, expect, it } from 'vitest';
import { reedHarmonics, reedLayout, roomImpulse } from './instruments/harmonium';
import { renderTanpuraString } from './instruments/tanpuraSynth';
import { tanpuraStringFreqs, TanpuraPlayer } from './instruments/tanpura';
import type { Instrument } from './instruments/types';
import { volumeToGain } from './mixer';

describe('tanpura tuning', () => {
  it('puts the low Sa an octave below the jodi and the first string between', () => {
    const [first, sa1, sa2, low] = tanpuraStringFreqs(120, 'P');
    expect(sa1).toBe(120);
    expect(sa2).toBe(120);
    expect(low).toBe(60);
    expect(first).toBeCloseTo(60 * 2 ** (7 / 12), 6); // mandra Pa
    expect(tanpuraStringFreqs(120, 'm')[0]).toBeCloseTo(60 * 2 ** (5 / 12), 6);
    expect(tanpuraStringFreqs(120, 'N')[0]).toBeCloseTo(60 * 2 ** (11 / 12), 6);
  });
});

describe('renderTanpuraString', () => {
  const sr = 24000;
  const freq = 130;
  const data = renderTanpuraString(sr, freq, 3);

  it('is normalised, finite and decays', () => {
    let peak = 0;
    for (const x of data) {
      expect(Number.isFinite(x)).toBe(true);
      peak = Math.max(peak, Math.abs(x));
    }
    expect(peak).toBeCloseTo(0.8, 5);
    const rms = (a: number, b: number) => {
      let s = 0;
      for (let i = a; i < b; i++) s += data[i] * data[i];
      return Math.sqrt(s / (b - a));
    };
    expect(rms(sr * 2, sr * 2.5)).toBeLessThan(rms(sr * 0.1, sr * 0.6));
  });

  it('is pitched at the requested frequency', () => {
    // Autocorrelation peak should sit at one period.
    const start = sr; // 1 s in, past the pluck
    const len = 4096;
    const corr = (lag: number) => {
      let s = 0;
      for (let i = 0; i < len; i++) s += data[start + i] * data[start + i + lag];
      return s;
    };
    const period = sr / freq;
    let best = 0;
    let bestLag = 0;
    for (let lag = Math.floor(period * 0.7); lag < period * 1.3; lag++) {
      const c = corr(lag);
      if (c > best) {
        best = c;
        bestLag = lag;
      }
    }
    expect(Math.abs(bestLag - period)).toBeLessThan(1.5);
  });
});

describe('TanpuraPlayer', () => {
  it('plucks the four strings in order on its own cycle', () => {
    const notes: { freq: number; time: number }[] = [];
    const fake: Instrument = {
      output: null as unknown as AudioNode,
      load: () => {},
      noteOn: (freq, time) => notes.push({ freq, time }),
      stop: () => {},
    };
    const p = new TanpuraPlayer(fake, 0.1);
    p.jodiHz = 120;
    p.cycleSeconds = 5;
    p.start(0);
    for (let t = 0; t <= 10; t += 0.025) p.tick(t);
    const times = notes.map((n) => +n.time.toFixed(3));
    expect(times.slice(0, 6)).toEqual([0.05, 1.15, 2.25, 3.35, 5.05, 6.15]);
    expect(notes[0].freq).toBeCloseTo(60 * 2 ** (7 / 12), 6);
    expect(notes[3].freq).toBe(60);
    expect(p.pluckAt(3.4)?.string).toBe(3);
  });
});

describe('harmonium reeds', () => {
  const power = (specs: { level: number }[]) => specs.reduce((s, r) => s + r.level ** 2, 0);

  it('sounds the chosen banks at the right octaves', () => {
    const layout = reedLayout({ bass: true, male: true, female: true });
    expect(layout.map((r) => r.ratio)).toEqual([0.5, 1, 2]);
    expect(reedLayout({ bass: false, male: false, female: true }).map((r) => r.reed)).toEqual(['female']);
  });

  it('falls back to the male reed when no stop is drawn', () => {
    expect(reedLayout({ bass: false, male: false, female: false }).map((r) => r.reed)).toEqual(['male']);
  });

  it('keeps loudness steady across stop combinations', () => {
    for (const stops of [
      { bass: false, male: true, female: false },
      { bass: true, male: true, female: false },
      { bass: true, male: true, female: true },
    ]) {
      expect(power(reedLayout(stops))).toBeCloseTo(1, 6);
    }
  });

  it('has a sawtooth-like spectrum with a reedy mid boost', () => {
    const h = reedHarmonics(40);
    expect(h[0]).toBe(0);
    expect(h[1]).toBeGreaterThan(h[2]);
    expect(h[5] * 5).toBeGreaterThan(h[1] * 1.3); // boosted vs plain 1/k
    expect(h[30] * 30).toBeCloseTo(1, 2); // back to 1/k high up
  });

  it('builds a finite, decaying room impulse', () => {
    const sr = 8000;
    const [l, r] = roomImpulse(sr, 1);
    expect(l.length).toBe(sr);
    expect(l).not.toEqual(r);
    const energy = (a: number, b: number) => l.slice(a, b).reduce((s, x) => s + x * x, 0);
    expect(l.every(Number.isFinite)).toBe(true);
    expect(energy(sr * 0.7, sr)).toBeLessThan(energy(0, sr * 0.3) / 20);
  });
});

describe('volumeToGain', () => {
  it('maps slider to gain', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(1)).toBe(1);
    expect(volumeToGain(0.5)).toBe(0.25);
    expect(volumeToGain(2)).toBe(1);
  });
});
