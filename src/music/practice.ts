import type { Taal } from '../data/types';

/** Laya trainer: ramp from `start` to `target` BPM, by `step` every `every` avartans. */
export interface TrainerPlan {
  start: number;
  target: number;
  step: number;
  every: number;
}

/** Tempo of avartan `cycle` (0-based) of the ramp. Holds at the target. */
export function trainerBpm({ start, target, step, every }: TrainerPlan, cycle: number): number {
  const moved = Math.floor(cycle / every) * step;
  return target >= start ? Math.min(target, start + moved) : Math.max(target, start - moved);
}

export type StopUnit = 'minutes' | 'cycles';

export interface StopAfter {
  on: boolean;
  amount: number;
  unit: StopUnit;
}

/**
 * Whether this beat is the closing sam: the first sam once `amount` avartans
 * have been played, or once `amount` minutes have passed.
 */
export function isClosingSam(
  beat: { index: number; cycle: number },
  elapsedSeconds: number,
  limit: StopAfter,
): boolean {
  if (!limit.on || beat.index !== 0 || beat.cycle === 0) return false;
  // The tolerance absorbs rounding in the summed beat times.
  return limit.unit === 'cycles' ? beat.cycle >= limit.amount : elapsedSeconds >= limit.amount * 60 - 1e-6;
}

/** Count-in length: as long as the taal's longest vibhag. */
export function countInBeats(taal: Taal): number {
  return Math.max(...taal.vibhags);
}

/** "3:05", or "1:03:05" from an hour on. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** The stop-on-sam setting in words, or null when it is off. */
export function stopAfterLabel(limit: StopAfter): string | null {
  if (!limit.on) return null;
  const n = limit.amount;
  const what = limit.unit === 'cycles' ? (n === 1 ? 'avartan' : 'avartans') : n === 1 ? 'minute' : 'minutes';
  return `Stops on sam after ${n} ${what}`;
}
