/**
 * The plucked tanpura: one recorded pluck per string, in two sets (Sa near C♯
 * and near G♯), shipped in `public/samples/tanpura/` (see the LICENSE.txt there).
 */
import type { TanpuraFirst } from '../instruments/tanpura';

export const PLUCK_DIR = 'samples/tanpura';

export type PluckSetName = 'male' | 'female';

interface PluckSet {
  /** Sa of the recorded middle strings, in Hz. The low Sa goes with it. */
  sa: number;
  /** Pitch of the recorded first string (a mandra Pa), in Hz. */
  paHz: number;
  /** Gain that brings the set level with the recorded tanpura. */
  level: number;
  first: string;
  jodi: string;
  kharaj: string;
}

export const PLUCK_SETS: Record<PluckSetName, PluckSet> = {
  male: { sa: 138.55, paHz: 104.03, level: 2.25, first: 'tn1str10', jodi: 'tn1str20', kharaj: 'tn1str40' },
  female: { sa: 207.88, paHz: 154.85, level: 3.33, first: 'tn2str10', jodi: 'tn2str20', kharaj: 'tn2str40' },
};

/** First string as a ratio of the middle Sa: mandra Pa, Ma or Ni, just intonation. */
const FIRST_RATIO: Record<TanpuraFirst, number> = { P: 3 / 4, m: 2 / 3, N: 15 / 16 };

/** How hard each string is struck: first, Sa, Sa, low Sa. */
const STRING_GAIN = [0.9, 0.8, 0.75, 1];

/** The set that needs the least retuning for this Sa. */
export function pluckSet(jodiHz: number): PluckSetName {
  const { male, female } = PLUCK_SETS;
  return jodiHz < Math.sqrt(male.sa * female.sa) ? 'male' : 'female';
}

export function pluckPath(name: string): string {
  return `${PLUCK_DIR}/${name}.mp3`;
}

/** The recordings one Sa needs, whichever the first string. */
export function pluckFiles(jodiHz: number): string[] {
  const { first, jodi, kharaj } = PLUCK_SETS[pluckSet(jodiHz)];
  return [first, jodi, kharaj];
}

export interface PluckChoice {
  file: string;
  /** Playback speed that brings the recording to the string's pitch. */
  rate: number;
  gain: number;
}

/** What to play for a string (0 first, 1 and 2 Sa, 3 low Sa). */
export function pickPluck(string: number, jodiHz: number, first: TanpuraFirst): PluckChoice {
  const set = PLUCK_SETS[pluckSet(jodiHz)];
  const gain = set.level * STRING_GAIN[string];
  // The first string is always made from the Pa recording; there is no Ma or Ni.
  if (string === 0) return { file: set.first, rate: (FIRST_RATIO[first] * jodiHz) / set.paHz, gain };
  return { file: string === 3 ? set.kharaj : set.jodi, rate: jodiHz / set.sa, gain };
}

/** Longest part of a recorded ring that is used, and the fade at its end. */
const MAX_RING = 16;
const RING_FADE = 0.5;

/** Cut a recorded pluck to length and fade its end, so it never stops abruptly. */
export function trimRing(data: Float32Array, sampleRate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(data.subarray(0, Math.round(MAX_RING * sampleRate)));
  const fade = Math.min(out.length, Math.round(RING_FADE * sampleRate));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}
