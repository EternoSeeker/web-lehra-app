/**
 * The lehra's instruments that strike each note: recordings every few notes,
 * built by `scripts/build-instruments.mjs` (CC0, see public/samples/). Each note
 * plays once and dies away.
 */
import manifest from './instruments.json';

export type SampledInstrumentId = keyof typeof manifest;
/** The harmonium and the sarangi have voices of their own. */
export type LehraInstrument = 'harmonium' | 'sarangi' | SampledInstrumentId;

export const LEHRA_INSTRUMENTS: { id: LehraInstrument; name: string; detail: string }[] = [
  { id: 'harmonium', name: 'Harmonium', detail: 'Bass, male and female reeds' },
  { id: 'sarangi', name: 'Sarangi', detail: 'Bowed, with real slides' },
  { id: 'sitar', name: 'Sitar', detail: 'Plucked' },
  { id: 'piano', name: 'Piano', detail: 'Grand piano' },
];

export interface InstrumentSample {
  /** MIDI note number of the recording. */
  midi: number;
  file: string;
  /** How far the recording is from that note, in cents. */
  cents: number;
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

/** The nearest recording to a frequency, retuned by playback speed. */
export function pickInstrumentSample(id: SampledInstrumentId, freq: number): InstrumentChoice {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const { samples, dir } = SAMPLE_SETS[id];
  const sample = samples.reduce((best, s) => (Math.abs(s.midi - midi) < Math.abs(best.midi - midi) ? s : best));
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
