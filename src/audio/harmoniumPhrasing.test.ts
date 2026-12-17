import { describe, expect, it } from 'vitest';
import { bellowsGain, keyPress, phraseVelocity, type PhrasePlace } from './harmoniumPhrasing';

const db = (gain: number) => 20 * Math.log10(gain);

describe('keyPress', () => {
  it('lifts a key just after a different swara goes down', () => {
    const key = keyPress(0.5, 0, 2, 'other');
    expect(key.hold).toBeGreaterThan(0.5);
    expect(key.joined).toBe(true);
    expect(key.attack).toBeGreaterThan(keyPress(0.5, null, 2, 'other').attack);
  });

  it('lifts before striking the same swara again, and does not join it', () => {
    expect(keyPress(0.5, 0, 2, 'same').hold).toBeCloseTo(0.455);
    expect(keyPress(0.1, 0, 2, 'same').hold).toBeCloseTo(0.08);
    expect(keyPress(0.5, 2, 2, 'other').joined).toBe(false);
  });

  it('closes the last key slowly, at its own length', () => {
    const key = keyPress(1.2, 2, 0, 'none');
    expect(key.hold).toBe(1.2);
    expect(key.release).toBeGreaterThan(keyPress(1.2, 2, 0, 'other').release);
  });
});

describe('phraseVelocity', () => {
  const place: PhrasePlace = {
    beat: 2,
    offset: 0,
    matras: 16,
    vibhagStarts: [0, 4, 8, 12],
    semitones: 4,
    median: 4,
    count: 0,
  };

  it('plays notes off the matra lighter and vibhag starts stronger', () => {
    expect(phraseVelocity({ ...place, offset: 0.5 })).toBeLessThan(phraseVelocity(place));
    expect(phraseVelocity({ ...place, beat: 4 })).toBeGreaterThan(phraseVelocity(place));
  });

  it('stays within a few dB anywhere in the cycle', () => {
    for (let count = 0; count < 200; count++) {
      const velocity = phraseVelocity({ ...place, beat: count % 16, semitones: (count % 30) - 12, count });
      expect(Math.abs(db(velocity))).toBeLessThan(2.5);
    }
  });
});

describe('bellowsGain', () => {
  it('swells and eases by less than 1 dB', () => {
    const gains = Array.from({ length: 400 }, (_, i) => db(bellowsGain(i / 8)));
    expect(Math.max(...gains)).toBeGreaterThan(0.5);
    expect(Math.min(...gains)).toBeLessThan(-0.5);
    expect(Math.max(...gains.map(Math.abs))).toBeLessThan(1);
  });
});
