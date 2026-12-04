import { describe, expect, it } from 'vitest';
import { renderTanpuraString } from './instruments/tanpuraSynth';
import { tanpuraStringFreqs, TanpuraPlayer } from './instruments/tanpura';
import type { Instrument } from './instruments/types';
import { volumeToGain } from './mixer';

describe('tanpura tuning', () => {
  it('tunes strings an octave below the lehra Sa', () => {
    const [first, sa1, sa2, low] = tanpuraStringFreqs(240, 'P');
    expect(sa1).toBe(120);
    expect(sa2).toBe(120);
    expect(low).toBe(60);
    expect(first).toBeCloseTo(60 * 2 ** (7 / 12), 6); // mandra Pa
    expect(tanpuraStringFreqs(240, 'm')[0]).toBeCloseTo(60 * 2 ** (5 / 12), 6);
    expect(tanpuraStringFreqs(240, 'N')[0]).toBeCloseTo(60 * 2 ** (11 / 12), 6);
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
    p.saHz = 240;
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

describe('volumeToGain', () => {
  it('maps slider to gain', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(1)).toBe(1);
    expect(volumeToGain(0.5)).toBe(0.25);
    expect(volumeToGain(2)).toBe(1);
  });
});
