/**
 * The recorded harmonium: one sample per key from C2 to D5, built by
 * `scripts/build-harmonium.mjs` (CC0, see public/samples/harmonium/).
 */
import manifest from './harmonium.json';

export interface HarmoniumSample {
  /** MIDI note number of the recorded key. */
  midi: number;
  file: string;
  /** How far the recording is from that note, in cents. */
  cents: number;
  /** Loop points, in seconds. */
  loopStart: number;
  loopEnd: number;
}

export const HARMONIUM_SAMPLES: HarmoniumSample[] = manifest.samples;
export const HARMONIUM_DIR = manifest.dir;
export const HARMONIUM_PAGE = manifest.source;

/** Past the top key by more than this, notes are made from one steady sample. */
const TOP_REACH = 2;

export interface SampleChoice {
  sample: HarmoniumSample;
  /** Playback speed that brings the sample to the wanted pitch. */
  rate: number;
}

/** The sample for a frequency: the nearest key, retuned by playback speed. */
export function pickSample(freq: number): SampleChoice {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const first = HARMONIUM_SAMPLES[0];
  const last = HARMONIUM_SAMPLES[HARMONIUM_SAMPLES.length - 1];
  const key =
    midi > last.midi + TOP_REACH ? manifest.extendMidi : Math.min(last.midi, Math.max(first.midi, Math.round(midi)));
  const sample = HARMONIUM_SAMPLES[key - first.midi];
  return { sample, rate: freq / (440 * 2 ** ((sample.midi - 69 + sample.cents / 100) / 12)) };
}
