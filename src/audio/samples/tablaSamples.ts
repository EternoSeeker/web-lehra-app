/**
 * The recorded tabla: one file per stroke, built by `scripts/build-tabla.mjs`
 * (CC0, see public/samples/tabla/).
 */
import type { Stroke } from '../../music/bols';
import manifest from './tabla.json';

export interface TablaStroke {
  file: string;
  /** The dayan is tuned to Sa; the bayan plays as recorded. */
  drum: 'dayan' | 'bayan';
  /** Level in the mix. */
  gain: number;
}

export const TABLA_STROKES = manifest.strokes as Record<Stroke, TablaStroke>;
export const TABLA_PAGE = manifest.source;
/** Sa of the dayan as recorded, in Hz. */
export const DAYAN_HZ = manifest.dayanHz;

export const tablaPath = (stroke: Stroke): string => `${manifest.dir}/${TABLA_STROKES[stroke].file}`;
export const TABLA_FILES: string[] = (Object.keys(TABLA_STROKES) as Stroke[]).map(tablaPath);

/** Playback speed that brings a stroke to the wanted tabla Sa. */
export function tablaRate(stroke: Stroke, saHz: number): number {
  return TABLA_STROKES[stroke].drum === 'dayan' ? saHz / DAYAN_HZ : 1;
}

/**
 * Seconds of silence before the strike. MP3 decoders differ in how much they
 * leave at the start, which would put a stroke late.
 */
export function onsetSeconds(samples: ArrayLike<number>, sampleRate: number): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (peak === 0) return 0;
  let i = 0;
  while (Math.abs(samples[i]) < 0.05 * peak) i++;
  return Math.max(0, i / sampleRate - 0.001);
}
