import { describe, expect, it } from 'vitest';
import { Scheduler, type ScheduledBeat } from './scheduler';

function setup(bpm: number, matras: number) {
  const clock = { now: 0 };
  const beats: ScheduledBeat[] = [];
  const s = new Scheduler({
    getTime: () => clock.now,
    onBeat: (b) => beats.push(b),
    lookahead: 0.1,
    bpm,
    matras,
  });
  /** Advance the fake clock in 25 ms ticks, like the worker does. */
  const advance = (seconds: number) => {
    const end = clock.now + seconds;
    while (clock.now < end - 1e-9) {
      clock.now = Math.min(end, clock.now + 0.025);
      s.tick();
    }
  };
  return { s, beats, clock, advance };
}

describe('Scheduler', () => {
  it('schedules beats on the audio clock at the right tempo', () => {
    const { s, beats, advance } = setup(60, 16);
    s.start(0.05);
    advance(3);
    expect(beats.map((b) => b.time)).toEqual([0.05, 1.05, 2.05, 3.05]);
    expect(beats.map((b) => b.index)).toEqual([0, 1, 2, 3]);
  });

  it('never schedules a beat later than the lookahead window', () => {
    const { s, beats, clock, advance } = setup(120, 16);
    s.start(0);
    for (let i = 0; i < 100; i++) {
      advance(0.025);
      const last = beats[beats.length - 1];
      expect(last.time).toBeLessThan(clock.now + 0.1 + 1e-9);
    }
  });

  it('wraps at the end of the cycle and counts avartans', () => {
    const { s, beats, advance } = setup(300, 10);
    s.start(0);
    advance(4.5); // 0.2 s per beat → 23 beats scheduled
    expect(beats[9]).toMatchObject({ index: 9, cycle: 0 });
    expect(beats[10]).toMatchObject({ index: 0, cycle: 1 });
    expect(beats[20]).toMatchObject({ index: 0, cycle: 2 });
  });

  it('applies tempo changes from the next unscheduled beat', () => {
    const { s, beats, advance } = setup(60, 16);
    s.start(0);
    advance(1.5); // beats at 0 and 1 scheduled
    s.setBpm(120);
    advance(2);
    const times = beats.map((b) => +b.time.toFixed(6));
    expect(times.slice(0, 5)).toEqual([0, 1, 2, 2.5, 3]);
  });

  it('can change tempo exactly on sam', () => {
    const beats: ScheduledBeat[] = [];
    const clock = { now: 0 };
    const s = new Scheduler({
      getTime: () => clock.now,
      onBeat: (b) => beats.push(b),
      bpmFor: (_index, cycle) => (cycle === 0 ? 60 : 120),
      lookahead: 0.1,
      bpm: 90,
      matras: 3,
    });
    s.start(0);
    for (clock.now = 0; clock.now < 4; clock.now += 0.025) s.tick();
    expect(beats.slice(0, 6).map((b) => +b.time.toFixed(6))).toEqual([0, 1, 2, 3, 3.5, 4]);
    expect(beats.slice(2, 5).map((b) => b.bpm)).toEqual([60, 120, 120]);
  });

  it('keeps the tempo at sam on every beat of its avartan', () => {
    const { s, beats, advance } = setup(60, 3);
    s.start(0);
    advance(0.5);
    s.setBpm(120); // in the middle of the first avartan
    advance(3);
    expect(beats.slice(0, 5).map((b) => [b.bpm, b.samBpm])).toEqual([
      [60, 60],
      [120, 60],
      [120, 60],
      [120, 120],
      [120, 120],
    ]);
  });

  it('schedules nothing after a beat that stops it', () => {
    const beats: ScheduledBeat[] = [];
    const s: Scheduler = new Scheduler({
      getTime: () => 0,
      onBeat: (b) => {
        beats.push(b);
        if (b.index === 2) s.stop();
      },
      lookahead: 10,
      bpm: 60,
      matras: 16,
    });
    s.start(0);
    expect(beats.map((b) => b.index)).toEqual([0, 1, 2]);
  });

  it('reports the current beat for the display', () => {
    const { s, advance } = setup(60, 16);
    s.start(0);
    advance(2.5);
    expect(s.beatAt(1.5)?.index).toBe(1);
    expect(s.beatAt(2)?.index).toBe(2);
    expect(s.beatAt(-1)).toBeNull();
  });

  it('stops scheduling when stopped', () => {
    const { s, beats, advance } = setup(60, 16);
    s.start(0);
    advance(1.2);
    const count = beats.length;
    s.stop();
    advance(3);
    expect(beats.length).toBe(count);
  });

  it('restarts from sam', () => {
    const { s, beats, clock, advance } = setup(60, 16);
    s.start(0);
    advance(3.2);
    beats.length = 0;
    s.start(clock.now + 0.05);
    expect(beats[0]).toMatchObject({ index: 0, cycle: 0 });
  });
});
