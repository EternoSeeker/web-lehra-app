import { describe, expect, it } from 'vitest';
import { LEHRAS } from '../../data/lehras';
import { slursFrom } from '../instruments/sampled';
import { compileLehra } from '../../music/sequence';
import { saFrequency, swaraFrequency } from '../../music/swara';
import {
  instrumentFiles,
  LEHRA_INSTRUMENTS,
  pickInstrumentSample,
  SAMPLE_SETS,
  type SampledInstrumentId,
} from './instrumentSamples';

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const midiOf = (freq: number) => 69 + 12 * Math.log2(freq / 440);
/** The shipped files (only their names are read). */
const files = Object.keys(import.meta.glob('../../../public/samples/*/*.mp3'));
const IDS = Object.keys(SAMPLE_SETS) as SampledInstrumentId[];

/** Every pitch the shipped lehras play, over all twelve Sa. */
const lehraNotes = LEHRAS.flatMap((l) =>
  compileLehra(l)
    .flat()
    .flatMap((ev) => Array.from({ length: 12 }, (_, sa) => swaraFrequency(saFrequency(sa), ev.semitones))),
);

describe('instrument samples', () => {
  it('lists the harmonium and every sampled instrument', () => {
    expect(LEHRA_INSTRUMENTS.map((i) => i.id).sort()).toEqual(['harmonium', ...IDS].sort());
  });

  it('ships every file, in rising order, looping only the bowed and blown ones', () => {
    for (const id of IDS) {
      const { samples, dir } = SAMPLE_SETS[id];
      const midis = samples.map((s) => s.midi);
      expect(midis).toEqual([...midis].sort((a, b) => a - b));
      for (const s of samples) {
        expect(files).toContain(`../../../public/${dir}/${s.file}`);
        expect(Math.abs(s.cents)).toBeLessThan(35);
        if (id === 'sitar' || id === 'piano') expect(s.loopEnd).toBeUndefined();
        else expect(s.loopEnd! - s.loopStart!).toBeGreaterThan(1.9);
      }
    }
  });

  it('reaches the lehra notes without stretching a recording far', () => {
    // The flute has nothing below C4, so low Sa takes that recording down.
    const reach: Record<SampledInstrumentId, number> = { violin: 4, sitar: 2, flute: 6, piano: 1 };
    for (const id of IDS) {
      for (const freq of lehraNotes) {
        const { sample } = pickInstrumentSample(id, freq);
        expect(Math.abs(midiOf(freq) - sample.midi)).toBeLessThanOrEqual(reach[id] + 0.01);
      }
    }
  });

  it('plays a recorded note at its exact pitch, allowing for its own tuning', () => {
    const { sample, rate, path } = pickInstrumentSample('violin', hz(60));
    expect([sample.midi, path]).toEqual([60, 'samples/violin/c4.mp3']);
    expect(rate).toBeCloseTo(2 ** (-sample.cents / 1200), 9);
  });

  it('plays the violin C5 and C♯5 from E5, as its C5 recording is dull', () => {
    expect([71, 72, 73, 76].map((m) => pickInstrumentSample('violin', hz(m)).sample.midi)).toEqual([69, 76, 76, 76]);
    expect(SAMPLE_SETS.violin.samples.map((s) => s.midi)).not.toContain(72);
  });

  it('slurs only into a different note that starts where the last one ends', () => {
    const last = { end: 2, freq: hz(60) };
    expect(slursFrom(last, 2, hz(62))).toBe(true);
    expect(slursFrom(null, 2, hz(62))).toBe(false);
    expect(slursFrom(last, 2, hz(60))).toBe(false);
    // The gap before a repeated note, even at the fastest tempo.
    expect(slursFrom(last, 2.015, hz(62))).toBe(false);
  });

  it('asks for each file once', () => {
    expect(instrumentFiles('flute', [hz(60), hz(61), hz(60)])).toEqual(['samples/flute/c4.mp3']);
  });
});
