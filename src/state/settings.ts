import { getTaal } from '../data/taals';
import { getLehra, lehrasForTaal } from '../data/lehras';
import { DEFAULT_REEDS, REEDS, type HarmoniumSound, type ReedStops } from '../audio/instruments/harmonium';
import type { TanpuraSound } from '../audio/engine';
import type { TanpuraFirst } from '../audio/instruments/tanpura';
import { LEHRA_INSTRUMENTS, type LehraInstrument } from '../audio/samples/instrumentSamples';
import type { Volumes } from '../audio/mixer';
import { clampBpm } from '../music/tapTempo';
import type { StopAfter, TrainerPlan } from '../music/practice';

export interface Settings {
  taalId: string;
  lehraId: string;
  instrument: LehraInstrument;
  bpm: number;
  saIndex: number;
  fineCents: number;
  lehraOn: boolean;
  /** Whether the full-cycle display shows the lehra's sargam under the bols. */
  showNotes: boolean;
  metronomeOn: boolean;
  /** The tabla playing the theka. */
  tablaOn: boolean;
  /** Not saved: sound only starts on an explicit tap. */
  tanpuraOn: boolean;
  tanpuraFirst: TanpuraFirst;
  /** `recorded` falls back to the plucked strings when there is no recording to play. */
  tanpuraSound: TanpuraSound;
  /** Seconds for one round of four plucks of the plucked tanpura. */
  tanpuraRound: number;
  /** Harmonium reed banks. */
  reeds: ReedStops;
  /** `recorded` falls back to the synth until its samples have loaded. */
  harmoniumSound: HarmoniumSound;
  countIn: boolean;
  stopAfter: StopAfter;
  trainer: TrainerPlan;
  volumes: Volumes;
}

export const TANPURA_ROUND_MIN = 4.5;
export const TANPURA_ROUND_MAX = 7.5;

export const DEFAULT_SETTINGS: Settings = {
  taalId: 'teental',
  lehraId: lehrasForTaal('teental')[0].id,
  instrument: 'harmonium',
  bpm: 90,
  saIndex: 1, // C♯ (Kali 1)
  fineCents: 0,
  lehraOn: true,
  showNotes: false,
  metronomeOn: true,
  tablaOn: false,
  tanpuraOn: false,
  tanpuraFirst: 'P',
  tanpuraSound: 'recorded',
  tanpuraRound: 6,
  reeds: DEFAULT_REEDS,
  harmoniumSound: 'recorded',
  countIn: false,
  stopAfter: { on: false, amount: 10, unit: 'minutes' },
  trainer: { start: 60, target: 120, step: 5, every: 2 },
  volumes: { master: 0.8, lehra: 0.8, tanpura: 0.6, tabla: 0.6, metronome: 0.6 },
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
  const sound: unknown = raw.tanpuraSound;
  const r = (raw.reeds ?? {}) as Partial<ReedStops>;
  const reeds = Object.fromEntries(
    REEDS.map((k) => [k, typeof r[k] === 'boolean' ? r[k] : d.reeds[k]]),
  ) as ReedStops;
  if (!REEDS.some((k) => reeds[k])) reeds.male = true;
  const stop = (raw.stopAfter ?? {}) as Partial<StopAfter>;
  const tr = (raw.trainer ?? {}) as Partial<TrainerPlan>;
  const bpmOr = (value: unknown, fallback: number) => (typeof value === 'number' ? clampBpm(value) : fallback);
  return {
    taalId,
    lehraId,
    instrument: LEHRA_INSTRUMENTS.find((i) => i.id === raw.instrument)?.id ?? d.instrument,
    bpm: typeof raw.bpm === 'number' ? clampBpm(raw.bpm) : d.bpm,
    saIndex: Math.round(num(raw.saIndex, d.saIndex, 0, 11)),
    fineCents: Math.round(num(raw.fineCents, d.fineCents, -50, 50)),
    lehraOn: typeof raw.lehraOn === 'boolean' ? raw.lehraOn : d.lehraOn,
    showNotes: typeof raw.showNotes === 'boolean' ? raw.showNotes : d.showNotes,
    metronomeOn: typeof raw.metronomeOn === 'boolean' ? raw.metronomeOn : d.metronomeOn,
    tablaOn: typeof raw.tablaOn === 'boolean' ? raw.tablaOn : d.tablaOn,
    tanpuraOn: typeof raw.tanpuraOn === 'boolean' ? raw.tanpuraOn : d.tanpuraOn,
    tanpuraFirst: first === 'P' || first === 'm' || first === 'N' ? first : d.tanpuraFirst,
    // 'synth' was saved before the plucked strings replaced it.
    tanpuraSound: sound === 'plucked' || sound === 'synth' ? 'plucked' : sound === 'recorded' ? 'recorded' : d.tanpuraSound,
    tanpuraRound: num(raw.tanpuraRound, d.tanpuraRound, TANPURA_ROUND_MIN, TANPURA_ROUND_MAX),
    reeds,
    harmoniumSound:
      raw.harmoniumSound === 'synth' || raw.harmoniumSound === 'recorded' ? raw.harmoniumSound : d.harmoniumSound,
    countIn: typeof raw.countIn === 'boolean' ? raw.countIn : d.countIn,
    stopAfter: {
      on: typeof stop.on === 'boolean' ? stop.on : d.stopAfter.on,
      amount: Math.round(num(stop.amount, d.stopAfter.amount, 1, 999)),
      unit: stop.unit === 'cycles' || stop.unit === 'minutes' ? stop.unit : d.stopAfter.unit,
    },
    trainer: {
      start: bpmOr(tr.start, d.trainer.start),
      target: bpmOr(tr.target, d.trainer.target),
      step: Math.round(num(tr.step, d.trainer.step, 1, 50)),
      every: Math.round(num(tr.every, d.trainer.every, 1, 32)),
    },
    volumes: {
      master: vol('master'),
      lehra: vol('lehra'),
      tanpura: vol('tanpura'),
      tabla: vol('tabla'),
      metronome: vol('metronome'),
    },
  };
}

/** The musical setup a link carries. Volumes and the rest stay the listener's own. */
export function toShareQuery(s: Settings): string {
  return new URLSearchParams({
    taal: s.taalId,
    lehra: s.lehraId,
    inst: s.instrument,
    bpm: String(s.bpm),
    sa: String(s.saIndex),
    fine: String(s.fineCents),
    first: s.tanpuraFirst,
  }).toString();
}

export const SHARE_KEYS = ['taal', 'lehra', 'inst', 'bpm', 'sa', 'fine', 'first'];

/** `base` with whatever a shared link's query sets, repaired like stored settings. */
export function fromShareQuery(query: string, base: Settings): Settings {
  const q = new URLSearchParams(query);
  if (!SHARE_KEYS.some((k) => q.has(k))) return base;
  const patch: Record<string, unknown> = {};
  const text = (key: string, field: string) => {
    const v = q.get(key);
    if (v) patch[field] = v;
  };
  const number = (key: string, field: string) => {
    const v = q.get(key)?.trim();
    if (v && Number.isFinite(Number(v))) patch[field] = Number(v);
  };
  text('taal', 'taalId');
  text('lehra', 'lehraId');
  text('inst', 'instrument');
  text('first', 'tanpuraFirst');
  number('bpm', 'bpm');
  number('sa', 'saIndex');
  number('fine', 'fineCents');
  return sanitize({ ...base, ...patch });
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
