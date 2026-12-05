import { describe, expect, it } from 'vitest';
import { makeSeamlessLoop } from './seamlessLoop';
import { pickRecording } from './tanpuraRecordings';

describe('pickRecording', () => {
  it('uses a recording of the key itself where one exists', () => {
    expect(pickRecording('P', 9)).toMatchObject({ key: 'A', shift: 0 });
    expect(pickRecording('P', 9)!.rate).toBeCloseTo(2 ** (-0.7 / 1200), 8); // file is 0.7 cents sharp
    expect(pickRecording('P', 5)).toMatchObject({ key: 'F', shift: 0 });
    expect(pickRecording('m', 4)).toMatchObject({ key: 'E', shift: 0 });
  });

  it('raises the highest recording for the keys above it', () => {
    expect(pickRecording('P', 8)).toMatchObject({ key: 'F', shift: 3 });
    expect(pickRecording('m', 5)).toMatchObject({ key: 'E', shift: 1 });
    expect(pickRecording('m', 8)).toMatchObject({ key: 'E', shift: 4 });
    expect(pickRecording('m', 8)!.rate).toBeCloseTo(2 ** ((400 - 2.9) / 1200), 8);
  });

  it('applies fine tuning to the playback rate', () => {
    expect(pickRecording('P', 9, 50)!.rate).toBeCloseTo(2 ** (49.3 / 1200), 8);
  });

  it('has nothing for a Ni first string', () => {
    expect(pickRecording('N', 0)).toBeNull();
  });
});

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
