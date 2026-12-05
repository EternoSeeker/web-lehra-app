/**
 * Picks a ragajunglism.org tanpura recording for a key. The built app loads it
 * from ragajunglism.org itself and credits the site; this project does not
 * commit or host the audio, for which no licence was found. The dev server
 * plays local copies instead.
 */
import manifest from './tanpuraRecordings.json';
import type { TanpuraFirst } from '../instruments/tanpura';

export const RECORDINGS_PAGE = 'https://ragajunglism.org/ragas/tanpuras/';

export interface RecordingChoice {
  url: string;
  file: string;
  /** Key of the recording being played, e.g. 'F'. */
  key: string;
  /** Semitones the recording is raised to reach the chosen key. */
  shift: number;
  /** Playback rate covering both the shift and fine tuning. */
  rate: number;
}

type SetName = keyof typeof manifest.sets;

/**
 * Each set lists recordings upward from A = 110 Hz, one per semitone. Keys above
 * the last recording are made by raising it. There is no Ni set. `cents` in the
 * manifest is how sharp each file measured; playback corrects for it.
 */
export function pickRecording(first: TanpuraFirst, saIndex: number, cents = 0): RecordingChoice | null {
  if (first === 'N') return null;
  const set = manifest.sets[first as SetName];
  const fromA = (((Math.round(saIndex) - 9) % 12) + 12) % 12;
  const index = Math.min(fromA, set.length - 1);
  const rec = set[index];
  const shift = fromA - index;
  return {
    url: import.meta.env.DEV
      ? `${import.meta.env.BASE_URL}${manifest.localDir}/${rec.file}`
      : `${manifest.sourceBase}/${rec.path}`,
    file: rec.file,
    key: rec.key,
    shift,
    rate: 2 ** ((shift + (cents - rec.cents) / 100) / 12),
  };
}
