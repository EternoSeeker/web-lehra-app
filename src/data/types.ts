/** A taal (rhythmic cycle). */
export interface Taal {
  id: string;
  name: string;
  /** Name in Devanagari, shown as an accent. */
  nameDevanagari: string;
  /** Number of matras (beats) in one avartan (cycle). */
  matras: number;
  /** Length of each vibhag (section). Must sum to `matras`. */
  vibhags: number[];
  /**
   * Marker for the first beat of each vibhag: 'X' = sam, '0' = khali,
   * any number ('2', '3', …) = tali (clap). One entry per vibhag.
   */
  marks: string[];
  /** Theka bols, one per matra. */
  theka: string[];
  /** Matras (counted from 1) whose bol the tabla plays lightly. */
  lightMatras?: number[];
}

/**
 * A lehra (nagma): a melody that repeats once per avartan.
 *
 * `beats` has exactly one string per matra. Each string holds one or more
 * whitespace-separated tokens that divide the matra equally:
 *   S r R g G m M P d D n N   swaras (lower case r g d n = komal, M = tivra Ma)
 *   S'  .N                     upper / lower octave (repeat for two octaves)
 *   -                          hold the previous note
 * Example: "g m" plays g and m in one matra, half a matra each.
 */
export interface Lehra {
  id: string;
  taalId: string;
  name: string;
  raga: string;
  /** Swaras allowed in the raga (no octave marks). Used to validate the melody. */
  ragaNotes: string[];
  beats: string[];
  /** A second form of the melody, played instead from `fromBpm` up. */
  drut?: { fromBpm: number; beats: string[] };
}
