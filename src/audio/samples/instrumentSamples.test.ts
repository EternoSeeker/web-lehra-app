import { describe, expect, it } from 'vitest';
import { LEHRAS } from '../../data/lehras';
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
  [l.beats, l.drut?.beats ?? []]
    .flatMap((beats) => compileLehra(l, beats).flat())
    .flatMap((ev) => Array.from({ length: 12 }, (_, sa) => swaraFrequency(saFrequency(sa), ev.semitones))),
);

describe('instrument samples', () => {
  it('lists the harmonium, the sarangi and every sampled instrument', () => {
    expect(LEHRA_INSTRUMENTS.map((i) => i.id).sort()).toEqual(['harmonium', 'sarangi', ...IDS].sort());
  });

  it('ships every file, in rising order', () => {
    for (const id of IDS) {
      const { samples, dir } = SAMPLE_SETS[id];
      const midis = samples.map((s) => s.midi);
      expect(midis).toEqual([...midis].sort((a, b) => a - b));
      for (const s of samples) {
        expect(files).toContain(`../../../public/${dir}/${s.file}`);
        expect(Math.abs(s.cents)).toBeLessThan(35);
      }
    }
  });

  it('reaches the lehra notes without stretching a recording far', () => {
    const reach: Record<SampledInstrumentId, number> = { sitar: 2, piano: 1 };
    for (const id of IDS) {
      const { samples } = SAMPLE_SETS[id];
      const top = samples[samples.length - 1].midi;
      for (const freq of lehraNotes) {
        const { sample } = pickInstrumentSample(id, freq);
        // Above the top recording there is nothing nearer: a taar Ga on a high Sa
        // is up to four semitones past the sitar's.
        const limit = midiOf(freq) > top + 0.01 ? 4 : reach[id];
        expect(Math.abs(midiOf(freq) - sample.midi)).toBeLessThanOrEqual(limit + 0.01);
      }
    }
  });

  it('plays a recorded note at its exact pitch, allowing for its own tuning', () => {
    const { sample, rate, path } = pickInstrumentSample('piano', hz(60));
    expect([sample.midi, path]).toEqual([60, 'samples/piano/c4.mp3']);
    expect(rate).toBeCloseTo(2 ** (-sample.cents / 1200), 9);
  });

  it('asks for each file once', () => {
    expect(instrumentFiles('piano', [hz(60), hz(60.4), hz(60)])).toEqual(['samples/piano/c4.mp3']);
  });
});
