import { describe, expect, it } from 'vitest';
import { TAALS } from './taals';
import { LEHRAS, lehrasForTaal } from './lehras';
import { validateTaal } from '../music/taal';
import { parseBeat } from '../music/swara';
import { compileLehra } from '../music/sequence';

describe('taal data', () => {
  it('has unique ids', () => {
    expect(new Set(TAALS.map((t) => t.id)).size).toBe(TAALS.length);
  });

  it.each(TAALS.map((t) => [t.id, t] as const))('%s is valid', (_id, taal) => {
    expect(validateTaal(taal)).toEqual([]);
  });

  it('has Teental with 16, Jhaptaal with 10 and Rupak with 7 matras', () => {
    expect(TAALS.find((t) => t.id === 'teental')?.matras).toBe(16);
    expect(TAALS.find((t) => t.id === 'jhaptaal')?.matras).toBe(10);
    expect(TAALS.find((t) => t.id === 'rupak')?.matras).toBe(7);
  });

  it.each(TAALS.map((t) => [t.id] as const))('%s has at least one lehra', (id) => {
    expect(lehrasForTaal(id).length).toBeGreaterThan(0);
  });
});

describe('lehra data', () => {
  it('has unique ids', () => {
    expect(new Set(LEHRAS.map((l) => l.id)).size).toBe(LEHRAS.length);
  });

  it.each(LEHRAS.map((l) => [l.id, l] as const))('%s fits its taal and raga', (_id, lehra) => {
    const taal = TAALS.find((t) => t.id === lehra.taalId);
    expect(taal, `unknown taal ${lehra.taalId}`).toBeDefined();
    for (const beats of [lehra.beats, ...(lehra.drut ? [lehra.drut.beats] : [])]) {
      expect(beats.length).toBe(taal!.matras);
      for (const beat of beats) {
        for (const tok of parseBeat(beat)) {
          if (tok.type === 'note') expect(lehra.ragaNotes).toContain(tok.swara);
        }
      }
      expect(() => compileLehra(lehra, beats)).not.toThrow();
    }
  });
});
