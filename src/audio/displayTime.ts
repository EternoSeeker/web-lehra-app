import { LIMITER_DELAY } from './mixer';

/** About one screen frame: what is read now is not on screen until the next. */
export const FRAME_LEAD = 1 / 60;

/** An output timestamp further behind the audio clock than this is not believed. */
const MAX_LATENCY = 1;

export type AudioClock = Pick<AudioContext, 'currentTime' | 'baseLatency' | 'outputLatency'> &
  Partial<Pick<AudioContext, 'getOutputTimestamp'>>;

/** The audio-clock position leaving the device at `now` (`performance.now()`, ms). */
function outputTime(ctx: AudioClock, now: number): number {
  const stamp = ctx.getOutputTimestamp?.();
  // Both are 0 until sound has started to come out.
  if (stamp?.contextTime && stamp.performanceTime) {
    const time = stamp.contextTime + (now - stamp.performanceTime) / 1000;
    if (time <= ctx.currentTime && time > ctx.currentTime - MAX_LATENCY) return time;
  }
  return ctx.currentTime - (ctx.outputLatency || 0) - (ctx.baseLatency || 0);
}

/**
 * The display's clock: the scheduled time that will be heard when a screen
 * update made at `now` is seen.
 */
export function displayTime(ctx: AudioClock, now: number): number {
  return outputTime(ctx, now) - LIMITER_DELAY + FRAME_LEAD;
}
