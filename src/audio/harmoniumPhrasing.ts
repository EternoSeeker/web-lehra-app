/*
 * How the harmonium joins one note to the next: fingered legato, the swell of
 * the bellows and a light phrasing of the loudness. Note times are never moved.
 */

/** One key going down and coming up again. */
export interface KeyPress {
  /** Seconds from going down until it is lifted. */
  hold: number;
  /** Seconds it takes to open. */
  attack: number;
  /** Time constant with which it closes. */
  release: number;
  /** Carries on from another key, so the reed is not heard starting afresh. */
  joined: boolean;
  velocity: number;
}

/** What comes after a note: the same swara, a different one, or nothing. */
export type Following = 'same' | 'other' | 'none';

/** A joined key is lifted this long after the next one has gone down. */
const OVERLAP = 0.008;
/** A repeated swara is lifted this long before it is struck again, at most. */
const LIFT = 0.045;

/**
 * The key for a note of `length` seconds. `previous` is the swara before it
 * (semitones above Sa), or null when nothing was sounding.
 */
export function keyPress(
  length: number,
  previous: number | null,
  semitones: number,
  following: Following,
  velocity = 1,
): KeyPress {
  const joined = previous !== null && previous !== semitones;
  const hold =
    following === 'none' ? length : following === 'same' ? length - Math.min(LIFT, length * 0.2) : length + OVERLAP;
  return {
    hold,
    attack: joined ? 0.03 : previous === null ? 0.006 : 0.012,
    release: following === 'none' ? 0.09 : 0.022,
    joined,
    velocity,
  };
}

/** Where a note falls, for its loudness. */
export interface PhrasePlace {
  /** Matra in the cycle (0-based) and how far into it (0 ≤ offset < 1). */
  beat: number;
  offset: number;
  matras: number;
  vibhagStarts: number[];
  semitones: number;
  /** The middle pitch of the melody. */
  median: number;
  /** Notes played before this one, which varies the touch from note to note. */
  count: number;
}

/** A repeatable number in -1..1. */
function unevenness(count: number): number {
  const x = Math.sin((count + 1) * 12.9898) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
}

const gainOf = (db: number) => 10 ** (db / 20);

/**
 * How hard a note is played, as a gain around 1: a gentle arch through the
 * avartan that builds into sam, higher notes a little stronger, vibhag starts
 * marked, notes off the matra lighter. A couple of dB at most.
 */
export function phraseVelocity(p: PhrasePlace): number {
  const pos = (p.beat + p.offset) / p.matras;
  const arch = -1.2 * Math.sin(Math.PI * Math.min(1, pos / 0.75)) + 1.2 * Math.max(0, (pos - 0.75) / 0.25);
  const high = Math.max(-1.2, Math.min(1.2, 0.12 * (p.semitones - p.median)));
  const stress = p.offset > 0 ? -1.5 : p.beat > 0 && p.vibhagStarts.includes(p.beat) ? 0.8 : 0;
  return gainOf(0.6 * (arch + high + stress + 0.4 * unevenness(p.count)));
}

/**
 * The bellows' pressure `matras` after the first sam, as a gain around 1: it
 * swells and eases about once every four matras.
 */
export function bellowsGain(matras: number): number {
  return gainOf(0.7 * Math.sin((2 * Math.PI * matras) / 4 - Math.PI / 2) + 0.25 * Math.sin((2 * Math.PI * matras) / 11.3));
}
