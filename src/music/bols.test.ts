import { describe, expect, it } from 'vitest';
import { TAALS } from '../data/taals';
import { BOLS } from './bols';

describe('bols', () => {
  it.each(TAALS.map((t) => [t.id, t] as const))('can play every bol of the %s theka', (_id, taal) => {
    for (const bol of taal.theka) expect(Object.keys(BOLS)).toContain(bol);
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
