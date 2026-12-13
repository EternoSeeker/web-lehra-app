import { describe, expect, it } from 'vitest';
import { parseBeat, parseToken, saFrequency, swaraDisplay, swaraFrequency, tanpuraSaFrequency } from './swara';
import { beatInfo, layaName, splitRows } from './taal';
import { compileLehra, lehraBeats } from './sequence';
import { TapTempo, clampBpm } from './tapTempo';
import { getTaal } from '../data/taals';
import type { Lehra } from '../data/types';

describe('swara parsing', () => {
  it('parses notes, octaves and holds', () => {
    expect(parseToken('S')).toEqual({ type: 'note', swara: 'S', octave: 0, semitones: 0 });
    expect(parseToken('d')).toMatchObject({ semitones: 8 });
    expect(parseToken('M')).toMatchObject({ semitones: 6 });
    expect(parseToken("S'")).toMatchObject({ octave: 1, semitones: 12 });
    expect(parseToken('.N')).toMatchObject({ octave: -1, semitones: -1 });
    expect(parseToken("P''")).toMatchObject({ semitones: 31 });
    expect(parseToken('-')).toEqual({ type: 'hold' });
  });

  it('rejects unknown tokens', () => {
    expect(() => parseToken('X')).toThrow();
    expect(() => parseToken("S'.")).toThrow();
    expect(() => parseBeat('  ')).toThrow();
  });

  it('splits a matra into several notes', () => {
    expect(parseBeat('g m').map((t) => (t.type === 'note' ? t.swara : '-'))).toEqual(['g', 'm']);
  });

  it('describes komal and tivra for display', () => {
    expect(swaraDisplay(parseToken('g'))).toEqual({ letter: 'G', komal: true, tivra: false, octave: 0 });
    expect(swaraDisplay(parseToken('M'))).toEqual({ letter: 'M', komal: false, tivra: true, octave: 0 });
    expect(swaraDisplay(parseToken('-'))).toBeNull();
  });
});

describe('frequencies', () => {
  it('places Sa near middle C', () => {
    expect(saFrequency(0)).toBeCloseTo(261.63, 1); // C
    expect(saFrequency(9)).toBeCloseTo(220, 1); // A below middle C
    expect(saFrequency(7)).toBeCloseTo(392, 0); // G
    expect(saFrequency(0, 100)).toBeCloseTo(saFrequency(1), 6);
    expect(saFrequency(0, -50)).toBeCloseTo(261.6256 * 2 ** (-0.5 / 12), 6);
  });

  it('keeps the tanpura Sa between A = 110 Hz and G♯', () => {
    const fromA = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => tanpuraSaFrequency(i));
    expect(fromA[0]).toBe(110);
    expect(fromA[11]).toBeCloseTo(207.65, 2);
    fromA.forEach((hz, n) => expect(hz).toBeCloseTo(110 * 2 ** (n / 12), 6));
    // An octave under the lehra, except G♯ which now matches it.
    for (let i = 0; i < 12; i++) expect(saFrequency(i) / tanpuraSaFrequency(i)).toBeCloseTo(i === 8 ? 1 : 2, 4);
    // Fine tuning never jumps an octave at either end of the range.
    expect(tanpuraSaFrequency(9, -50)).toBeCloseTo(106.87, 2);
    expect(tanpuraSaFrequency(8, 50)).toBeCloseTo(213.74, 2);
  });

  it('computes swara ratios', () => {
    expect(swaraFrequency(200, 12)).toBeCloseTo(400, 6);
    expect(swaraFrequency(200, 7)).toBeCloseTo(299.66, 1);
  });
});

describe('taal structure', () => {
  const teental = getTaal('teental')!;
  const jhaptaal = getTaal('jhaptaal')!;

  it('marks sam, tali and khali in Teental', () => {
    const kinds = Array.from({ length: 16 }, (_, i) => beatInfo(teental, i).kind);
    expect(kinds[0]).toBe('sam');
    expect(kinds[4]).toBe('tali');
    expect(kinds[8]).toBe('khali');
    expect(kinds[12]).toBe('tali');
    expect(kinds.filter((k) => k === 'beat')).toHaveLength(12);
    expect(beatInfo(teental, 8).mark).toBe('0');
    expect(beatInfo(teental, 9).mark).toBeNull();
  });

  it('marks vibhags 2+3+2+3 in Jhaptaal', () => {
    const marks = Array.from({ length: 10 }, (_, i) => beatInfo(jhaptaal, i).mark);
    expect(marks).toEqual(['X', null, '2', null, null, '0', null, '3', null, null]);
    expect(beatInfo(jhaptaal, 9)).toMatchObject({ matra: 10, vibhagIndex: 3, bol: 'Na' });
  });

  it('wraps indexes into the cycle', () => {
    expect(beatInfo(teental, 16).kind).toBe('sam');
  });

  it('splits the cycle into even display rows', () => {
    expect(splitRows([4, 4, 4, 4], 12)).toEqual([[0, 1], [2, 3]]);
    expect(splitRows([4, 4, 4, 4], 8)).toEqual([[0, 1], [2, 3]]);
    expect(splitRows([2, 3, 2, 3], 12)).toEqual([[0, 1, 2, 3]]);
    expect(splitRows([2, 3, 2, 3], 8)).toEqual([[0, 1], [2, 3]]);
    expect(splitRows([3, 4], 4)).toEqual([[0], [1]]); // Rupak-like
    // Phone width
    expect(splitRows([4, 4, 4, 4], 5)).toEqual([[0], [1], [2], [3]]);
    expect(splitRows([2, 3, 2, 3], 5)).toEqual([[0, 1], [2, 3]]);
    expect(splitRows([3, 2, 2], 5)).toEqual([[0], [1, 2]]);
  });

  it('names the laya', () => {
    expect(layaName(50)).toBe('Vilambit');
    expect(layaName(100)).toBe('Madhya');
    expect(layaName(200)).toBe('Drut');
  });
});

describe('compileLehra', () => {
  const lehra: Lehra = {
    id: 't', taalId: 'x', name: 't', raga: 't', ragaNotes: [],
    beats: ['S', '-', 'g m', 'P -'],
  };

  it('extends held notes and splits divided matras', () => {
    const byBeat = compileLehra(lehra);
    const r = { restrike: false };
    expect(byBeat[0]).toEqual([{ beat: 0, offset: 0, duration: 2, semitones: 0, ...r }]);
    expect(byBeat[1]).toEqual([]);
    expect(byBeat[2]).toEqual([
      { beat: 2, offset: 0, duration: 0.5, semitones: 3, ...r },
      { beat: 2, offset: 0.5, duration: 0.5, semitones: 5, ...r },
    ]);
    expect(byBeat[3]).toEqual([{ beat: 3, offset: 0, duration: 1, semitones: 7, ...r }]);
  });

  it('marks repeated swaras for re-striking, including across sam', () => {
    const byBeat = compileLehra({ ...lehra, beats: ['S', 'S', 'R R', 'G S'] });
    expect(byBeat.flat().map((e) => e.restrike)).toEqual([true, false, true, false, false, true]);
    // A different octave is a different note.
    expect(compileLehra({ ...lehra, beats: ['S', "S'"] }).flat().map((e) => e.restrike)).toEqual([false, false]);
  });

  it('rejects a lehra that starts with a hold', () => {
    expect(() => compileLehra({ ...lehra, beats: ['-', 'S'] })).toThrow();
  });
});

describe('lehraBeats', () => {
  const lehra: Lehra = { id: 't', taalId: 'x', name: 't', raga: 't', ragaNotes: [], beats: ['S'] };

  it('plays the drut form from its tempo up', () => {
    const both = { ...lehra, drut: { fromBpm: 160, beats: ['P'] } };
    expect(lehraBeats(both, 159)).toEqual(['S']);
    expect(lehraBeats(both, 160)).toEqual(['P']);
    expect(lehraBeats(lehra, 300)).toEqual(['S']);
  });
});

describe('tap tempo', () => {
  it('needs two taps and averages intervals', () => {
    const t = new TapTempo();
    expect(t.tap(0)).toBeNull();
    expect(t.tap(500)).toBe(120);
    expect(t.tap(1000)).toBe(120);
    expect(t.tap(1700)).toBe(106); // 1700 ms over 3 intervals = 105.9 BPM
  });

  it('starts again after a long pause', () => {
    const t = new TapTempo();
    t.tap(0);
    t.tap(1000);
    expect(t.tap(5000)).toBeNull();
    expect(t.tap(5250)).toBe(240);
  });

  it('clamps tempo', () => {
    expect(clampBpm(10)).toBe(30);
    expect(clampBpm(999)).toBe(300);
    expect(clampBpm(Number.NaN)).toBe(30);
  });
});
