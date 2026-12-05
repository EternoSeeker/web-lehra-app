import { getTaal } from '../data/taals';
import { getLehra, lehrasForTaal } from '../data/lehras';
import { DEFAULT_REEDS, REEDS, type HarmoniumSound, type ReedStops } from '../audio/instruments/harmonium';
import type { TanpuraSound } from '../audio/engine';
import type { TanpuraFirst } from '../audio/instruments/tanpura';
import type { Volumes } from '../audio/mixer';
import { clampBpm } from '../music/tapTempo';

export interface Settings {
  taalId: string;
  lehraId: string;
  bpm: number;
  saIndex: number;
  fineCents: number;
  lehraOn: boolean;
  /** Whether the full-cycle display shows the lehra's sargam under the bols. */
  showNotes: boolean;
  metronomeOn: boolean;
  /** Not saved: sound only starts on an explicit tap. */
  tanpuraOn: boolean;
  tanpuraFirst: TanpuraFirst;
  /** `recorded` falls back to the synth when there is no recording to play. */
  tanpuraSound: TanpuraSound;
  /** Seconds for one round of four plucks. */
  tanpuraCycle: number;
  /** Harmonium reed banks used for the lehra. */
  reeds: ReedStops;
  /** `recorded` falls back to the synth until its samples have loaded. */
  harmoniumSound: HarmoniumSound;
  volumes: Volumes;
}

export const TANPURA_CYCLE_MIN = 3;
export const TANPURA_CYCLE_MAX = 9;

export const DEFAULT_SETTINGS: Settings = {
  taalId: 'teental',
  lehraId: lehrasForTaal('teental')[0].id,
  bpm: 90,
  saIndex: 1, // C♯ (Kali 1)
  fineCents: 0,
  lehraOn: true,
  showNotes: false,
  metronomeOn: true,
  tanpuraOn: false,
  tanpuraFirst: 'P',
  tanpuraSound: 'recorded',
  tanpuraCycle: 5,
  reeds: DEFAULT_REEDS,
  harmoniumSound: 'recorded',
  volumes: { master: 0.8, lehra: 0.8, tanpura: 0.6, metronome: 0.6 },
};

export type Action =
  | { type: 'patch'; patch: Partial<Omit<Settings, 'volumes' | 'taalId'>> }
  | { type: 'setTaal'; taalId: string }
  | { type: 'setBpm'; bpm: number }
  | { type: 'nudgeBpm'; delta: number }
  | { type: 'setVolume'; channel: keyof Volumes; value: number };

export function reducer(s: Settings, a: Action): Settings {
  switch (a.type) {
    case 'patch':
      return sanitize({ ...s, ...a.patch });
    case 'setTaal': {
      if (!getTaal(a.taalId) || a.taalId === s.taalId) return s;
      return sanitize({ ...s, taalId: a.taalId, lehraId: lehrasForTaal(a.taalId)[0]?.id ?? '' });
    }
    case 'setBpm':
      return { ...s, bpm: clampBpm(a.bpm) };
    case 'nudgeBpm':
      return { ...s, bpm: clampBpm(s.bpm + a.delta) };
    case 'setVolume':
      return { ...s, volumes: { ...s.volumes, [a.channel]: clamp01(a.value) } };
  }
}

function clamp01(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

/** Repair anything invalid (e.g. from old or hand-edited storage). */
export function sanitize(raw: Partial<Settings> & Record<string, unknown>): Settings {
  const d = DEFAULT_SETTINGS;
  const taalId = typeof raw.taalId === 'string' && getTaal(raw.taalId) ? raw.taalId : d.taalId;
  const lehra = typeof raw.lehraId === 'string' ? getLehra(raw.lehraId) : undefined;
  const lehraId = lehra && lehra.taalId === taalId ? lehra.id : lehrasForTaal(taalId)[0].id;
  const v = (raw.volumes ?? {}) as Partial<Volumes>;
  const vol = (k: keyof Volumes) => (typeof v[k] === 'number' ? clamp01(v[k]) : d.volumes[k]);
  const first = raw.tanpuraFirst;
  const r = (raw.reeds ?? {}) as Partial<ReedStops>;
  const reeds = Object.fromEntries(
    REEDS.map((k) => [k, typeof r[k] === 'boolean' ? r[k] : d.reeds[k]]),
  ) as ReedStops;
  if (!REEDS.some((k) => reeds[k])) reeds.male = true;
  return {
    taalId,
    lehraId,
    bpm: typeof raw.bpm === 'number' ? clampBpm(raw.bpm) : d.bpm,
    saIndex: Math.round(num(raw.saIndex, d.saIndex, 0, 11)),
    fineCents: Math.round(num(raw.fineCents, d.fineCents, -50, 50)),
    lehraOn: typeof raw.lehraOn === 'boolean' ? raw.lehraOn : d.lehraOn,
    showNotes: typeof raw.showNotes === 'boolean' ? raw.showNotes : d.showNotes,
    metronomeOn: typeof raw.metronomeOn === 'boolean' ? raw.metronomeOn : d.metronomeOn,
    tanpuraOn: typeof raw.tanpuraOn === 'boolean' ? raw.tanpuraOn : d.tanpuraOn,
    tanpuraFirst: first === 'P' || first === 'm' || first === 'N' ? first : d.tanpuraFirst,
    tanpuraSound: raw.tanpuraSound === 'synth' || raw.tanpuraSound === 'recorded' ? raw.tanpuraSound : d.tanpuraSound,
    tanpuraCycle: num(raw.tanpuraCycle, d.tanpuraCycle, TANPURA_CYCLE_MIN, TANPURA_CYCLE_MAX),
    reeds,
    harmoniumSound:
      raw.harmoniumSound === 'synth' || raw.harmoniumSound === 'recorded' ? raw.harmoniumSound : d.harmoniumSound,
    volumes: { master: vol('master'), lehra: vol('lehra'), tanpura: vol('tanpura'), metronome: vol('metronome') },
  };
}

const KEY = 'lehra.settings.v1';

type KV = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadSettings(storage: KV | null = defaultStorage()): Settings {
  try {
    const text = storage?.getItem(KEY);
    if (!text) return DEFAULT_SETTINGS;
    return sanitize({ ...JSON.parse(text), tanpuraOn: false });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings, storage: KV | null = defaultStorage()): void {
  try {
    const { tanpuraOn: _omit, ...rest } = s;
    storage?.setItem(KEY, JSON.stringify(rest));
  } catch {
    /* storage full or blocked: settings just won't persist */
  }
}
