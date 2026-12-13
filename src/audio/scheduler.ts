import { clampBpm } from '../music/tapTempo';

export interface ScheduledBeat {
  /** Matra index within the cycle (0-based). */
  index: number;
  /** Avartan number since play started (0-based). */
  cycle: number;
  /** Audio-clock time of the beat, in seconds. */
  time: number;
  /** Tempo this beat was scheduled at. */
  bpm: number;
  /** Tempo at this avartan's sam, for choices that last the whole cycle. */
  samBpm: number;
}

export interface SchedulerOptions {
  /** Current audio-clock time in seconds. */
  getTime: () => number;
  /** Called once per beat, slightly ahead of time. */
  onBeat: (beat: ScheduledBeat, secondsPerBeat: number) => void;
  /** Asked before each beat; a tempo returned here applies from that beat on. */
  bpmFor?: (index: number, cycle: number) => number | undefined;
  /** How far ahead of the clock to schedule, in seconds. */
  lookahead?: number;
  bpm: number;
  matras: number;
}

const HISTORY = 64;

/**
 * Lookahead beat scheduler. Call `tick()` often (every ~25 ms); it hands every
 * beat that falls inside the lookahead window to `onBeat`, which schedules the
 * actual sounds on the audio clock. Timing therefore never depends on timer
 * accuracy, only on the audio clock.
 */
export class Scheduler {
  private readonly getTime: () => number;
  private readonly onBeat: SchedulerOptions['onBeat'];
  private readonly bpmFor: SchedulerOptions['bpmFor'];
  private readonly lookahead: number;
  private bpm: number;
  private matras: number;
  private nextTime = 0;
  private nextIndex = 0;
  private nextCycle = 0;
  private samBpm = 0;
  private history: ScheduledBeat[] = [];
  running = false;

  constructor(opts: SchedulerOptions) {
    this.getTime = opts.getTime;
    this.onBeat = opts.onBeat;
    this.bpmFor = opts.bpmFor;
    this.lookahead = opts.lookahead ?? 0.12;
    this.bpm = clampBpm(opts.bpm);
    this.matras = opts.matras;
  }

  get secondsPerBeat(): number {
    return 60 / this.bpm;
  }

  /** Start from sam at `startTime` (audio-clock seconds). */
  start(startTime: number): void {
    this.nextTime = startTime;
    this.nextIndex = 0;
    this.nextCycle = 0;
    this.history = [];
    this.running = true;
    this.tick();
  }

  stop(): void {
    this.running = false;
  }

  /** New tempo applies from the next unscheduled beat. */
  setBpm(bpm: number): void {
    this.bpm = clampBpm(bpm);
  }

  setMatras(matras: number): void {
    this.matras = matras;
    if (this.nextIndex >= matras) {
      this.nextIndex = 0;
      this.nextCycle++;
    }
  }

  tick(): void {
    if (!this.running) return;
    const horizon = this.getTime() + this.lookahead;
    // `onBeat` may call stop(), which ends the loop after that beat.
    while (this.running && this.nextTime < horizon) {
      const bpm = this.bpmFor?.(this.nextIndex, this.nextCycle);
      if (bpm !== undefined) this.bpm = clampBpm(bpm);
      if (this.nextIndex === 0) this.samBpm = this.bpm;
      const beat: ScheduledBeat = {
        index: this.nextIndex,
        cycle: this.nextCycle,
        time: this.nextTime,
        bpm: this.bpm,
        samBpm: this.samBpm,
      };
      this.history.push(beat);
      if (this.history.length > HISTORY) this.history.shift();
      this.onBeat(beat, this.secondsPerBeat);
      this.nextTime += this.secondsPerBeat;
      this.nextIndex++;
      if (this.nextIndex >= this.matras) {
        this.nextIndex = 0;
        this.nextCycle++;
      }
    }
  }

  /** The most recent scheduled beat at or before `time`, for the display. */
  beatAt(time: number): ScheduledBeat | null {
    for (let i = this.history.length - 1; i >= 0; i--) {
      if (this.history[i].time <= time) return this.history[i];
    }
    return null;
  }
}
