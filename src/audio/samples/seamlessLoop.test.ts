import { describe, expect, it } from 'vitest';
import { makeSeamlessLoop } from './seamlessLoop';

describe('makeSeamlessLoop', () => {
  const sr = 2000;
  const cycle = 3.2;
  // A drone with a pluck pattern that repeats every `cycle` seconds.
  const signal = new Float32Array(sr * 30).map((_, i) => {
    const t = i / sr;
    const since = t % cycle;
    return Math.sin(2 * Math.PI * 110 * t) * (0.2 + 0.6 * Math.exp(-since * 2));
  });
  const options = { minSeconds: 10, maxSeconds: 15, fadeSeconds: 1, matchSeconds: 4 };
  const [loop] = makeSeamlessLoop([signal], sr, options);

  it('chooses a whole number of pluck cycles', () => {
    expect(loop.length / sr).toBeCloseTo(4 * cycle, 2);
  });

  it('joins end to start without a jump or a level change', () => {
    // The wrapped signal should carry on exactly as the original does.
    for (let i = 0; i < sr; i++) expect(loop[i]).toBeCloseTo(signal[loop.length + i], 2);
  });

  it('refuses audio that is too short', () => {
    expect(() => makeSeamlessLoop([signal.subarray(0, sr * 5)], sr, options)).toThrow();
  });
});
