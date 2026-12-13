import { describe, expect, it } from 'vitest';
import { reedHarmonics, reedLayout, roomImpulse } from './instruments/harmonium';
import { TanpuraPlayer, type PluckVoice } from './instruments/tanpura';
import { pickPluck, PLUCK_SETS, pluckFiles, pluckPath, pluckSet, trimRing } from './samples/tanpuraPlucks';
import { volumeToGain } from './mixer';

describe('plucked tanpura strings', () => {
  /** Pitch a string sounds at: the recording's pitch times its playback rate. */
  const sounding = (string: number, jodi: number, first: 'P' | 'm' | 'N') => {
    const set = PLUCK_SETS[pluckSet(jodi)];
    const recorded = [set.paHz, set.sa, set.sa, set.sa / 2][string];
    return pickPluck(string, jodi, first).rate * recorded;
  };

  it('ships every recording it asks for', () => {
    const files = Object.keys(import.meta.glob('../../public/samples/tanpura/*.mp3'));
    for (const jodi of [110, 207.65]) {
      for (const name of pluckFiles(jodi)) expect(files).toContain(`../../public/${pluckPath(name)}`);
    }
  });

  it('uses the set whose Sa is nearer', () => {
    expect([110, 164.81, 174.61, 207.65].map(pluckSet)).toEqual(['male', 'male', 'female', 'female']);
    expect(pluckFiles(130)).toEqual(['tn1str10', 'tn1str20', 'tn1str40']);
    expect(pluckFiles(196)).toEqual(['tn2str10', 'tn2str20', 'tn2str40']);
  });

  it('tunes the first string below Sa and the others to it', () => {
    for (const jodi of [110, 138.59, 196]) {
      expect(sounding(0, jodi, 'P')).toBeCloseTo((jodi * 3) / 4, 6);
      expect(sounding(0, jodi, 'm')).toBeCloseTo((jodi * 2) / 3, 6);
      expect(sounding(0, jodi, 'N')).toBeCloseTo((jodi * 15) / 16, 6);
      const set = PLUCK_SETS[pluckSet(jodi)];
      for (const string of [1, 2, 3]) expect(pickPluck(string, jodi, 'P').rate).toBeCloseTo(jodi / set.sa, 9);
    }
  });

  it('cuts a long ring and fades its end', () => {
    const out = trimRing(new Float32Array(2000).fill(1), 100);
    expect(out.length).toBe(1600);
    expect(out[1549]).toBe(1);
    expect(out[1575]).toBeLessThan(0.6);
    expect(out[1599]).toBe(0);
  });
});

describe('TanpuraPlayer', () => {
  it('plucks the four strings in order on its own cycle', () => {
    const plucks: { string: number; time: number }[] = [];
    const fake: PluckVoice = {
      pluck: (string, _jodiHz, _first, time) => plucks.push({ string, time }),
      stop: () => {},
    };
    const p = new TanpuraPlayer(fake, 0.1);
    p.cycleSeconds = 6;
    p.start(0);
    for (let t = 0; t <= 12; t += 0.025) p.tick(t);
    expect(plucks.slice(0, 6).map((n) => +n.time.toFixed(3))).toEqual([0.05, 1.25, 2.45, 3.65, 6.05, 7.25]);
    expect(plucks.slice(0, 5).map((n) => n.string)).toEqual([0, 1, 2, 3, 0]);
    expect(p.pluckAt(3.7)?.string).toBe(3);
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
