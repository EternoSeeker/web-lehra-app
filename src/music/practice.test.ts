import { describe, expect, it } from 'vitest';
import { getTaal } from '../data/taals';
import { countInBeats, formatDuration, isClosingSam, stopAfterLabel, trainerBpm, type StopAfter } from './practice';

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

describe('formatDuration', () => {
  it('shows minutes and seconds, and hours only when needed', () => {
    expect([0, 5, 65, 599, 3599, 3600, 3725].map(formatDuration)).toEqual([
      '0:00',
      '0:05',
      '1:05',
      '9:59',
      '59:59',
      '1:00:00',
      '1:02:05',
    ]);
  });

  it('never goes negative or shows fractions', () => {
    expect(formatDuration(-3)).toBe('0:00');
    expect(formatDuration(61.9)).toBe('1:01');
  });
});

describe('stopAfterLabel', () => {
  it('is null when off', () => {
    expect(stopAfterLabel({ on: false, amount: 10, unit: 'minutes' })).toBeNull();
  });

  it('names the limit, singular or plural', () => {
    expect(stopAfterLabel({ on: true, amount: 10, unit: 'minutes' })).toBe('Stops on sam after 10 minutes');
    expect(stopAfterLabel({ on: true, amount: 1, unit: 'minutes' })).toBe('Stops on sam after 1 minute');
    expect(stopAfterLabel({ on: true, amount: 8, unit: 'cycles' })).toBe('Stops on sam after 8 avartans');
    expect(stopAfterLabel({ on: true, amount: 1, unit: 'cycles' })).toBe('Stops on sam after 1 avartan');
  });
});
