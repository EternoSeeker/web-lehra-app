import { describe, expect, it } from 'vitest';
import { reedLayout, samplesFor } from '../instruments/harmonium';
import { HARMONIUM_DIR, HARMONIUM_SAMPLES, pickSample } from './harmoniumSamples';
import { SampleBank } from './sampleBank';

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** The shipped files (only their names are read). */
const files = Object.keys(import.meta.glob('../../../public/samples/harmonium/*.mp3'));

describe('harmonium samples', () => {
  it('has a file and a sane loop for every key from C2 to D5', () => {
    expect(HARMONIUM_SAMPLES.map((s) => s.midi)).toEqual(Array.from({ length: 39 }, (_, i) => 36 + i));
    for (const s of HARMONIUM_SAMPLES) {
      expect(files).toContain(`../../../public/${HARMONIUM_DIR}/${s.file}`);
      expect(s.loopEnd - s.loopStart).toBeGreaterThan(1.9);
      expect(Math.abs(s.cents)).toBeLessThan(25);
    }
  });

  it('plays each key at its exact pitch, allowing for the recording being sharp', () => {
    const { sample, rate } = pickSample(hz(60));
    expect(sample.midi).toBe(60);
    expect(rate).toBeCloseTo(2 ** (-sample.cents / 1200), 9);
  });

  it('retunes the nearest key for pitches between notes', () => {
    const { sample, rate } = pickSample(hz(60.3));
    expect(sample.midi).toBe(60);
    expect(rate).toBeCloseTo(2 ** ((30 - sample.cents) / 1200), 9);
  });

  it('reaches beyond the keyboard by changing speed', () => {
    expect(pickSample(hz(33)).sample.midi).toBe(36);
    expect(pickSample(hz(76)).sample.midi).toBe(74);
    const high = pickSample(hz(85));
    expect(high.sample.midi).toBe(73);
    expect(high.rate).toBeCloseTo(2 ** ((1200 - high.sample.cents) / 1200), 9);
  });

  it('asks for one file per note and drawn reed, without repeats', () => {
    const layout = reedLayout({ bass: true, male: true, female: false });
    expect(samplesFor([hz(60), hz(60), hz(72)], layout).sort()).toEqual(['c3.mp3', 'c4.mp3', 'c5.mp3']);
  });
});

describe('SampleBank', () => {
  const settle = () => new Promise((done) => setTimeout(done, 0));

  it('fetches each file once and reports when all have arrived', async () => {
    const asked: string[] = [];
    const bank = new SampleBank(async (file) => (asked.push(file), file.toUpperCase()));
    bank.want(['a', 'b']);
    bank.want(['a', 'b']);
    expect(bank.status).toBe('loading');
    await settle();
    expect(asked).toEqual(['a', 'b']);
    expect(bank.get('a')).toBe('A');
    expect(bank.status).toBe('ready');
  });

  it('leaves a failed file alone until asked to retry', async () => {
    let calls = 0;
    const bank = new SampleBank(async () => {
      if (++calls === 1) throw new Error('offline');
      return 'ok';
    });
    const warn = console.warn;
    console.warn = () => {};
    bank.want(['a']);
    await settle();
    console.warn = warn;
    bank.want(['a']);
    expect([calls, bank.status]).toEqual([1, 'failed']);
    bank.retry();
    await settle();
    expect([calls, bank.status, bank.get('a')]).toEqual([2, 'ready', 'ok']);
  });
});
