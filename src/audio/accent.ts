/** How much louder the lehra is on sam. */
export const LEHRA_SAM = 1.55;
/** The level rises over this long just before sam, so that it does not click. */
const RISE_SECONDS = 0.012;

/**
 * Lean into sam: raise the lehra's level as sam sounds, keep it up for the
 * first half of the matra, then ease back, so that a long first note does not
 * stay loud. `spb` is the length of the matra in seconds.
 */
export function accentSam(level: AudioParam, time: number, spb: number): void {
  level.setValueAtTime(1, time - RISE_SECONDS);
  level.linearRampToValueAtTime(LEHRA_SAM, time);
  level.setTargetAtTime(1, time + Math.min(0.6, spb * 0.5), Math.min(0.25, spb * 0.2));
}
