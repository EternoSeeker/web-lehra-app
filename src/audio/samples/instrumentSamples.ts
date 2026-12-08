/**
 * The lehra's instruments besides the harmonium: recordings every few notes,
 * built by `scripts/build-instruments.mjs` (CC0, see public/samples/). Violin
 * and flute loop for as long as a note lasts; sitar and piano notes die away.
 */
import manifest from './instruments.json';

export type SampledInstrumentId = keyof typeof manifest;
export type LehraInstrument = 'harmonium' | SampledInstrumentId;

export const LEHRA_INSTRUMENTS: { id: LehraInstrument; name: string; detail: string }[] = [
  { id: 'harmonium', name: 'Harmonium', detail: 'Bass, male and female reeds' },
  { id: 'violin', name: 'Violin', detail: 'Bowed' },
  { id: 'sitar', name: 'Sitar', detail: 'Plucked' },
  { id: 'flute', name: 'Flute', detail: 'Concert flute' },
  { id: 'piano', name: 'Piano', detail: 'Grand piano' },
];

export interface InstrumentSample {
  /** MIDI note number of the recording. */
  midi: number;
  file: string;
  /** How far the recording is from that note, in cents. */
  cents: number;
  /** Loop points in seconds; absent for a note that plays once. */
  loopStart?: number;
  loopEnd?: number;
  /** Also plays every pitch from this MIDI number up to its own, however far. */
  from?: number;
}

interface SampleSet {
  source: string;
  dir: string;
  samples: InstrumentSample[];
}

export const SAMPLE_SETS: Record<SampledInstrumentId, SampleSet> = manifest;

export interface InstrumentChoice {
  sample: InstrumentSample;
  /** Path of the file under the app's base URL. */
  path: string;
  /** Playback speed that brings the sample to the wanted pitch. */
  rate: number;
}

/** The nearest recording to a frequency (or one reaching down to it), retuned by playback speed. */
export function pickInstrumentSample(id: SampledInstrumentId, freq: number): InstrumentChoice {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const { samples, dir } = SAMPLE_SETS[id];
  const sample =
    samples.find((s) => s.from !== undefined && midi >= s.from && midi < s.midi) ??
    samples.reduce((best, s) => (Math.abs(s.midi - midi) < Math.abs(best.midi - midi) ? s : best));
  return {
    sample,
    path: `${dir}/${sample.file}`,
    rate: freq / (440 * 2 ** ((sample.midi - 69 + sample.cents / 100) / 12)),
  };
}

/** The files needed to play these notes. */
export function instrumentFiles(id: SampledInstrumentId, freqs: number[]): string[] {
  return [...new Set(freqs.map((f) => pickInstrumentSample(id, f).path))];
}
