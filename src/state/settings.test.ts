import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, reducer, sanitize, saveSettings } from './settings';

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

  it('clamps tempo changes', () => {
    expect(reducer(DEFAULT_SETTINGS, { type: 'nudgeBpm', delta: -500 }).bpm).toBe(30);
    expect(reducer(DEFAULT_SETTINGS, { type: 'setBpm', bpm: 1000 }).bpm).toBe(300);
  });
});
