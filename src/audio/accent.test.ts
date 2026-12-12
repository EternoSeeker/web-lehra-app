import { describe, expect, it } from 'vitest';
import { accentSam, LEHRA_SAM } from './accent';

/** Records what is scheduled on an AudioParam. */
function recordingParam() {
  const calls: [string, number, number, number?][] = [];
  const param = {
    setValueAtTime: (v: number, t: number) => void calls.push(['set', v, t]),
    linearRampToValueAtTime: (v: number, t: number) => void calls.push(['ramp', v, t]),
    setTargetAtTime: (v: number, t: number, tau: number) => void calls.push(['target', v, t, tau]),
  };
  return { param: param as unknown as AudioParam, calls };
}

describe('lehra sam accent', () => {
  it.each([30, 90, 300])('rises on sam and is back within about a matra at %i BPM', (bpm) => {
    const spb = 60 / bpm;
    const { param, calls } = recordingParam();
    accentSam(param, 10, spb);
    const [set, ramp, target] = calls;
    expect(set.slice(0, 2)).toEqual(['set', 1]);
    expect(set[2]).toBeLessThan(10);
    expect(ramp).toEqual(['ramp', LEHRA_SAM, 10]);
    expect(target.slice(0, 2)).toEqual(['target', 1]);
    expect(target[2]).toBeGreaterThan(10);
    // Three time constants after it starts to fall, little of the accent is left.
    expect(target[2] + 3 * target[3]! - 10).toBeLessThanOrEqual(spb * 1.11);
  });
});
