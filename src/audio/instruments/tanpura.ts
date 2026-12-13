import { SampleBank, type BankStatus } from '../samples/sampleBank';
import { pickPluck, pluckFiles, pluckPath, trimRing } from '../samples/tanpuraPlucks';
import { VoiceSet } from './types';

export type TanpuraFirst = 'P' | 'm' | 'N';

/** Uneven timing of a hand: each pluck is this far off at most, in seconds. */
const JITTER = 0.012;

/** Whatever sounds a string when the player plucks it. */
export interface PluckVoice {
  pluck(string: number, jodiHz: number, first: TanpuraFirst, time: number, velocity: number): void;
  stop(time: number, fadeSeconds?: number): void;
}

/** Plays the recorded string plucks, retuned by playback speed. */
export class TanpuraStrings implements PluckVoice {
  readonly output: GainNode;
  private readonly bank: SampleBank<AudioBuffer>;
  private readonly voices = new VoiceSet();

  constructor(
    private readonly ctx: BaseAudioContext,
    /** Called as recordings arrive or fail. */
    onChange: () => void,
  ) {
    this.output = ctx.createGain();
    this.bank = new SampleBank((name) => this.fetchPluck(name), onChange);
  }

  /** Fetch the recordings for this Sa. */
  load(jodiHz: number): void {
    this.bank.want(pluckFiles(jodiHz));
  }

  /** State of the recordings last asked for. */
  get status(): BankStatus {
    return this.bank.status;
  }

  /** Try recordings that failed to load again. */
  retry(): void {
    this.bank.retry();
  }

  pluck(string: number, jodiHz: number, first: TanpuraFirst, time: number, velocity: number): void {
    const choice = pickPluck(string, jodiHz, first);
    const buffer = this.bank.get(choice.file);
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = choice.rate;
    const gain = this.ctx.createGain();
    gain.gain.value = choice.gain * velocity;
    src.connect(gain).connect(this.output);
    src.start(Math.max(this.ctx.currentTime, time + (Math.random() * 2 - 1) * JITTER));
    this.voices.add({ gain, sources: [src] });
  }

  stop(time: number, fadeSeconds = 0.6): void {
    this.voices.stopAll(time, fadeSeconds);
  }

  private async fetchPluck(name: string): Promise<AudioBuffer> {
    const res = await fetch(`${import.meta.env.BASE_URL}${pluckPath(name)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const decoded = await this.ctx.decodeAudioData(await res.arrayBuffer());
    const data = trimRing(decoded.getChannelData(0), decoded.sampleRate);
    const buffer = this.ctx.createBuffer(1, data.length, decoded.sampleRate);
    buffer.copyToChannel(data, 0);
    return buffer;
  }
}

/** Fraction of the round to wait after each of the four strings. */
const GAPS = [0.2, 0.2, 0.2, 0.4];

export interface Pluck {
  string: number;
  time: number;
}

/**
 * Plucks the four strings in the usual order on its own slow cycle,
 * independent of the lehra tempo.
 */
export class TanpuraPlayer {
  on = false;
  jodiHz = 130.81;
  first: TanpuraFirst = 'P';
  cycleSeconds = 6;
  private nextTime = 0;
  private nextString = 0;
  private plucks: Pluck[] = [];

  constructor(
    private readonly strings: PluckVoice,
    private readonly lookahead = 0.15,
  ) {}

  start(now: number): void {
    this.on = true;
    this.nextTime = now + 0.05;
    this.nextString = 0;
  }

  stop(now: number, fadeSeconds = 1.2): void {
    this.on = false;
    this.strings.stop(now, fadeSeconds);
  }

  /** Retune: fade out what is ringing and begin a fresh cycle. */
  retune(now: number): void {
    if (!this.on) return;
    this.strings.stop(now, 0.15);
    this.start(now);
  }

  tick(now: number): void {
    if (!this.on) return;
    while (this.nextTime < now + this.lookahead) {
      const s = this.nextString;
      this.strings.pluck(s, this.jodiHz, this.first, this.nextTime, 0.9 + 0.1 * Math.random());
      this.plucks.push({ string: s, time: this.nextTime });
      if (this.plucks.length > 8) this.plucks.shift();
      this.nextTime += GAPS[s] * this.cycleSeconds;
      this.nextString = (s + 1) % 4;
    }
  }

  /** Most recent pluck at or before `time`, for the display. */
  pluckAt(time: number): Pluck | null {
    for (let i = this.plucks.length - 1; i >= 0; i--) {
      if (this.plucks[i].time <= time) return this.plucks[i];
    }
    return null;
  }
}
