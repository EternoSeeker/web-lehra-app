import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  fromShareQuery,
  loadSettings,
  reducer,
  sanitize,
  saveSettings,
  toShareQuery,
} from './settings';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

describe('settings', () => {
  it('round-trips through storage, without the tanpura on/off', () => {
    const store = memoryStorage();
    const s = { ...DEFAULT_SETTINGS, bpm: 133, saIndex: 4, tanpuraOn: true };
    saveSettings(s, store);
    expect(loadSettings(store)).toEqual({ ...s, tanpuraOn: false });
  });

  it('falls back to defaults for missing or broken data', () => {
    expect(loadSettings(memoryStorage())).toEqual(DEFAULT_SETTINGS);
    const store = memoryStorage();
    store.setItem('lehra.settings.v1', '{not json');
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
  });

  it('repairs invalid values', () => {
    const s = sanitize({
      taalId: 'nope',
      bpm: 9999,
      saIndex: 40,
      fineCents: -300,
      tanpuraFirst: 'X' as never,
      volumes: { master: 5, lehra: -1 } as never,
    });
    expect(s.taalId).toBe('teental');
    expect(s.bpm).toBe(300);
    expect(s.saIndex).toBe(11);
    expect(s.fineCents).toBe(-50);
    expect(s.tanpuraFirst).toBe('P');
    expect(s.volumes).toMatchObject({ master: 1, lehra: 0, tanpura: DEFAULT_SETTINGS.volumes.tanpura });
  });

  it('keeps harmonium reeds valid, with at least one drawn', () => {
    expect(sanitize({}).reeds).toEqual(DEFAULT_SETTINGS.reeds);
    expect(sanitize({ reeds: { bass: false, male: false, female: true } }).reeds).toEqual({
      bass: false,
      male: false,
      female: true,
    });
    expect(sanitize({ reeds: { bass: false, male: false, female: false } }).reeds.male).toBe(true);
    expect(sanitize({ reeds: { bass: 'yes' } as never }).reeds.bass).toBe(DEFAULT_SETTINGS.reeds.bass);
  });

  it('plays the recorded harmonium unless the synth was chosen', () => {
    expect(sanitize({}).harmoniumSound).toBe('recorded');
    expect(sanitize({ harmoniumSound: 'synth' }).harmoniumSound).toBe('synth');
    expect(sanitize({ harmoniumSound: 'organ' as never }).harmoniumSound).toBe('recorded');
  });

  it('leaves the tabla off unless it was switched on, and remembers it', () => {
    expect(sanitize({}).tablaOn).toBe(false);
    expect(sanitize({ tablaOn: 'yes' as never }).tablaOn).toBe(false);
    const store = memoryStorage();
    saveSettings({ ...DEFAULT_SETTINGS, tablaOn: true }, store);
    expect(loadSettings(store).tablaOn).toBe(true);
  });

  it('gives saved volumes from before the tabla its default', () => {
    const volumes = { master: 0.5, lehra: 0.5, tanpura: 0.5, metronome: 0.5 };
    expect(sanitize({ volumes: volumes as never }).volumes.tabla).toBe(DEFAULT_SETTINGS.volumes.tabla);
  });

  it('plays the harmonium unless another instrument was chosen', () => {
    expect(sanitize({}).instrument).toBe('harmonium');
    expect(sanitize({ instrument: 'sitar' }).instrument).toBe('sitar');
    expect(sanitize({ instrument: 'banjo' as never }).instrument).toBe('harmonium');
  });

  it('hides the lehra notes unless they were switched on', () => {
    expect(sanitize({}).showNotes).toBe(false);
    expect(sanitize({ showNotes: true }).showNotes).toBe(true);
    expect(sanitize({ showNotes: 'yes' as never }).showNotes).toBe(false);
  });

  it('picks a lehra that belongs to the taal', () => {
    const s = sanitize({ taalId: 'jhaptaal', lehraId: 'teental-desh' });
    expect(s.lehraId).toBe('jhaptaal-kirwani');
  });

  it('switches lehra when the taal changes', () => {
    const s = reducer(DEFAULT_SETTINGS, { type: 'setTaal', taalId: 'jhaptaal' });
    expect(s).toMatchObject({ taalId: 'jhaptaal', lehraId: 'jhaptaal-kirwani' });
  });

  it('keeps the practice settings valid', () => {
    expect(sanitize({})).toMatchObject({
      countIn: false,
      stopAfter: DEFAULT_SETTINGS.stopAfter,
      trainer: DEFAULT_SETTINGS.trainer,
    });
    const s = sanitize({
      stopAfter: { on: true, amount: 0, unit: 'hours' as never },
      trainer: { start: 5, target: 900, step: 0, every: 2.6 },
    });
    expect(s.stopAfter).toEqual({ on: true, amount: 1, unit: 'minutes' });
    expect(s.trainer).toEqual({ start: 30, target: 300, step: 1, every: 3 });
  });

  it('carries the musical setup through a shared link, keeping the listener volumes', () => {
    const teacher = sanitize({
      ...DEFAULT_SETTINGS,
      taalId: 'jhaptaal',
      lehraId: 'jhaptaal-kirwani',
      instrument: 'sitar',
      bpm: 72,
      saIndex: 8,
      fineCents: -12,
      tanpuraFirst: 'm',
    });
    const student = sanitize({ ...DEFAULT_SETTINGS, volumes: { ...DEFAULT_SETTINGS.volumes, lehra: 0.2 } });
    expect(fromShareQuery(toShareQuery(teacher), student)).toEqual({ ...teacher, volumes: student.volumes });
  });

  it('ignores a link without a setup and repairs a bad one', () => {
    const base = sanitize({ bpm: 111, saIndex: 5 });
    expect(fromShareQuery('', base)).toBe(base);
    expect(fromShareQuery('?utm_source=x', base)).toBe(base);
    const s = fromShareQuery('?taal=nope&lehra=nope&bpm=fast&sa=&fine=900&first=Z', base);
    expect(s).toMatchObject({ taalId: 'teental', bpm: 111, saIndex: 5, fineCents: 50, tanpuraFirst: 'P' });
    expect(s.lehraId).toBe('teental-desh');
  });

  it('drops the tanpura settings that no longer exist and takes the default speed', () => {
    const store = memoryStorage();
    store.setItem('lehra.settings.v1', JSON.stringify({ tanpuraSound: 'recorded', tanpuraCycle: 5 }));
    const s = loadSettings(store);
    expect(s).toEqual(DEFAULT_SETTINGS);
    expect(s.tanpuraRound).toBe(6);
    expect(sanitize({ tanpuraRound: 99 }).tanpuraRound).toBe(7.5);
  });

  it('plays the harmonium for an instrument that no longer exists', () => {
    expect(sanitize({ instrument: 'violin' as never }).instrument).toBe('harmonium');
    expect(fromShareQuery('?inst=flute', DEFAULT_SETTINGS).instrument).toBe('harmonium');
  });

  it('clamps tempo changes', () => {
    expect(reducer(DEFAULT_SETTINGS, { type: 'nudgeBpm', delta: -500 }).bpm).toBe(30);
    expect(reducer(DEFAULT_SETTINGS, { type: 'setBpm', bpm: 1000 }).bpm).toBe(300);
  });
});
