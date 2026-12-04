import { VoiceSet, type Instrument } from './types';
import { renderTanpuraString } from './tanpuraSynth';

export type TanpuraFirst = 'P' | 'm' | 'N';

const FIRST_SEMITONES: Record<TanpuraFirst, number> = { P: 7, m: 5, N: 11 };

/**
 * Tanpura tuning for a lehra Sa: the tanpura sits an octave below the lehra.
 * Strings: first (mandra Pa / Ma / Ni), Sa, Sa, kharaj (low) Sa.
 */
export function tanpuraStringFreqs(saHz: number, first: TanpuraFirst): number[] {
  const sa = saHz / 2;
  const low = saHz / 4;
  return [low * 2 ** (FIRST_SEMITONES[first] / 12), sa, sa, low];
}

/** Plays rendered tanpura string buffers. Implements the shared Instrument interface. */
export class TanpuraStrings implements Instrument {
  readonly output: GainNode;
  private readonly cache = new Map<string, { freq: number; buffer: AudioBuffer }>();
  private readonly voices = new VoiceSet();

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  /** Pre-render the strings for this Sa (Pa tuning); others render on first use. */
  load(saHz: number): void {
    for (const f of tanpuraStringFreqs(saHz, 'P')) this.bufferFor(f);
  }

  /**
   * A buffer for `freq`. Any cached buffer within 60 cents is reused at an
   * adjusted playback rate, so fine-tuning Sa doesn't re-render.
   */
  private bufferFor(freq: number): { freq: number; buffer: AudioBuffer } {
    for (const e of this.cache.values()) {
      if (Math.abs(1200 * Math.log2(freq / e.freq)) < 60) return e;
    }
    const data = renderTanpuraString(this.ctx.sampleRate, freq, 7, Math.round(freq * 100));
    const buffer = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
    buffer.getChannelData(0).set(data);
    const entry = { freq, buffer };
    this.cache.set(freq.toFixed(2), entry);
    if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value!);
    return entry;
  }

  /** `duration` is ignored: a plucked string rings out on its own. */
  noteOn(freq: number, time: number, _duration: number, velocity = 1): void {
    const { freq: bufFreq, buffer } = this.bufferFor(freq);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = freq / bufFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.55 * velocity;
    src.connect(gain).connect(this.output);
    src.start(time);
    this.voices.add({ gain, sources: [src] });
  }

  stop(time: number, fadeSeconds = 0.6): void {
    this.voices.stopAll(time, fadeSeconds);
  }
}

/** Fraction of the cycle to wait after each of the four strings. */
const GAPS = [0.22, 0.22, 0.22, 0.34];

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
  saHz = 261.63;
  first: TanpuraFirst = 'P';
  cycleSeconds = 5;
  private nextTime = 0;
  private nextString = 0;
  private plucks: Pluck[] = [];

  constructor(
    private readonly strings: Instrument,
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
      const freqs = tanpuraStringFreqs(this.saHz, this.first);
      const s = this.nextString;
      // The second Sa string is a hair sharp, like two real strings beating gently.
      const f = s === 2 ? freqs[s] * 2 ** (1.2 / 1200) : freqs[s];
      this.strings.noteOn(f, this.nextTime, 0, 0.9 + 0.1 * Math.random());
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
