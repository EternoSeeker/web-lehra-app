import { describe, expect, it } from 'vitest';
import { displayTime, FRAME_LEAD, type AudioClock } from './displayTime';
import { LIMITER_DELAY } from './mixer';

function clock(stamp?: AudioTimestamp): AudioClock {
  return {
    currentTime: 10,
    baseLatency: 0.01,
    outputLatency: 0.04,
    getOutputTimestamp: stamp && (() => stamp),
  };
}

const shift = FRAME_LEAD - LIMITER_DELAY;

describe('display time', () => {
  it('carries the output timestamp forward to now', () => {
    const ctx = clock({ contextTime: 9.9, performanceTime: 5000 });
    expect(displayTime(ctx, 5020)).toBeCloseTo(9.92 + shift);
  });

  it.each<[string, AudioTimestamp | undefined]>([
    ['is missing', undefined],
    ['has not started', { contextTime: 0, performanceTime: 0 }],
    ['is ahead of the audio clock', { contextTime: 9.9, performanceTime: 4000 }],
    ['is far behind the audio clock', { contextTime: 2, performanceTime: 5000 }],
  ])('uses the reported latencies when the timestamp %s', (_, stamp) => {
    expect(displayTime(clock(stamp), 5000)).toBeCloseTo(9.95 + shift);
  });

  it('manages without any latency figures', () => {
    const ctx = { currentTime: 10 } as AudioClock;
    expect(displayTime(ctx, 5000)).toBeCloseTo(10 + shift);
  });
});
