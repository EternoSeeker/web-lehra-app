import { describe, expect, it } from 'vitest';
import { getTaal } from '../data/taals';
import { countInBeats, isClosingSam, trainerBpm, type StopAfter } from './practice';

describe('laya trainer', () => {
  const up = { start: 60, target: 72, step: 5, every: 2 };

  it('steps up every N avartans and holds at the target', () => {
    expect([0, 1, 2, 3, 4, 6, 20].map((c) => trainerBpm(up, c))).toEqual([60, 60, 65, 65, 70, 72, 72]);
  });

  it('can step down', () => {
    const down = { start: 100, target: 90, step: 4, every: 1 };
    expect([0, 1, 2, 3, 9].map((c) => trainerBpm(down, c))).toEqual([100, 96, 92, 90, 90]);
  });

  it('stays put when start and target match', () => {
    expect(trainerBpm({ ...up, target: 60 }, 8)).toBe(60);
  });
});

describe('stop on sam', () => {
  const cycles: StopAfter = { on: true, amount: 3, unit: 'cycles' };
  const minutes: StopAfter = { on: true, amount: 2, unit: 'minutes' };

  it('closes on the sam after the last avartan', () => {
    expect(isClosingSam({ index: 0, cycle: 2 }, 0, cycles)).toBe(false);
    expect(isClosingSam({ index: 0, cycle: 3 }, 0, cycles)).toBe(true);
    expect(isClosingSam({ index: 5, cycle: 3 }, 0, cycles)).toBe(false);
  });

  it('waits for sam once the minutes are up', () => {
    expect(isClosingSam({ index: 7, cycle: 9 }, 130, minutes)).toBe(false);
    expect(isClosingSam({ index: 0, cycle: 9 }, 119, minutes)).toBe(false);
    expect(isClosingSam({ index: 0, cycle: 10 }, 119.9999999, minutes)).toBe(true);
  });

  it('never closes on the opening sam, or when off', () => {
    expect(isClosingSam({ index: 0, cycle: 0 }, 999, minutes)).toBe(false);
    expect(isClosingSam({ index: 0, cycle: 9 }, 999, { ...cycles, on: false })).toBe(false);
  });
});

describe('count-in', () => {
  it('lasts as long as the longest vibhag', () => {
    expect(['teental', 'jhaptaal', 'rupak'].map((id) => countInBeats(getTaal(id)!))).toEqual([4, 3, 3]);
  });
});
