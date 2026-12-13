import type { Lehra } from '../data/types';
import { parseBeat } from './swara';

/** One note of a compiled lehra, positioned in matras from sam. */
export interface NoteEvent {
  /** Matra index (0-based) the note starts in. */
  beat: number;
  /** Fraction of the matra at which it starts (0 ≤ offset < 1). */
  offset: number;
  /** Length in matras, including any held `-`. */
  duration: number;
  semitones: number;
  /**
   * The next note (wrapping round to sam) is the same swara, so the player
   * lifts the key briefly to strike it again instead of sustaining.
   */
  restrike: boolean;
}

/** The lehra's notation at a tempo: its drut form from `drut.fromBpm` up. */
export function lehraBeats(lehra: Lehra, bpm: number): string[] {
  return lehra.drut && bpm >= lehra.drut.fromBpm ? lehra.drut.beats : lehra.beats;
}

/**
 * Turn a lehra's notation into timed note events. Holds lengthen the
 * previous note; a hold at the very start of the cycle is an error.
 * Returns events grouped by matra so the scheduler can look them up per beat.
 */
export function compileLehra(lehra: Lehra, beats: string[] = lehra.beats): NoteEvent[][] {
  const byBeat: NoteEvent[][] = beats.map(() => []);
  let last: NoteEvent | null = null;
  beats.forEach((beat, b) => {
    const tokens = parseBeat(beat);
    const step = 1 / tokens.length;
    tokens.forEach((tok, k) => {
      if (tok.type === 'hold') {
        if (!last) throw new Error(`${lehra.id}: cannot start with a hold`);
        last.duration += step;
        return;
      }
      last = { beat: b, offset: k * step, duration: step, semitones: tok.semitones, restrike: false };
      byBeat[b].push(last);
    });
  });
  const all = byBeat.flat();
  all.forEach((ev, i) => {
    ev.restrike = all.length > 1 && all[(i + 1) % all.length].semitones === ev.semitones;
  });
  return byBeat;
}
