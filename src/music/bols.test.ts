import { describe, expect, it } from 'vitest';
import { TAALS } from '../data/taals';
import { BOLS, LIGHT_WEIGHT, matraWeight, SAM_WEIGHT } from './bols';

describe('bols', () => {
  it.each(TAALS.map((t) => [t.id, t] as const))('can play every bol of the %s theka', (_id, taal) => {
    for (const bol of taal.theka) expect(Object.keys(BOLS)).toContain(bol);
  });

  it.each(TAALS.map((t) => [t.id, t] as const))('strikes the sam of %s hardest', (_id, taal) => {
    const weights = taal.theka.map((_bol, i) => matraWeight(taal, i));
    expect(weights[0]).toBe(SAM_WEIGHT);
    expect(Math.max(...weights.slice(1))).toBeLessThan(weights[0]);
    for (const matra of taal.lightMatras ?? []) {
      expect(matra).toBeGreaterThan(1);
      expect(matra).toBeLessThanOrEqual(taal.matras);
    }
  });

  it('plays the 4th, 8th and 16th Dha of Teental lightly, and no other', () => {
    const teental = TAALS.find((t) => t.id === 'teental')!;
    const light = teental.theka.flatMap((_bol, i) => (matraWeight(teental, i) === LIGHT_WEIGHT ? [i + 1] : []));
    expect(light).toEqual([4, 8, 16]);
  });

  it('plays the hits of a bol in order, within its matra', () => {
    for (const hits of Object.values(BOLS)) {
      expect(hits[0].at).toBe(0);
      hits.forEach((h, i) => {
        expect(h.at).toBeLessThan(1);
        if (i > 0) expect(h.at).toBeGreaterThanOrEqual(hits[i - 1].at);
      });
    }
  });

  it('shares a matra equally between the syllables of TiRaKiTa', () => {
    expect(BOLS.TiRaKiTa.map((h) => h.at)).toEqual([0, 0.25, 0.5, 0.75]);
  });

  it('leaves the ringing bass out of the khali bols', () => {
    for (const bol of ['Tin', 'Ti', 'Ta']) {
      expect(BOLS[bol].map((h) => h.stroke)).not.toContain('ghe');
    }
    for (const bol of ['Dha', 'Dhin', 'Dhi']) expect(BOLS[bol].map((h) => h.stroke)).toContain('ghe');
  });
});
