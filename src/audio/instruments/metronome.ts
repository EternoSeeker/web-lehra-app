import type { BeatKind } from '../../music/taal';
import { VoiceSet } from './types';

interface ClickSound {
  partials: [freq: number, level: number][];
  decay: number;
  gain: number;
  type: OscillatorType;
  /** Pitch at the start, as a multiple of the final pitch (gives a "tok"). */
  drop: number;
}

/**
 * Sam: bright bell. Tali: firm wooden click. Khali: lower, hollow "tok".
 * Other beats: a soft tick.
 */
export const CLICKS: Record<BeatKind, ClickSound> = {
  sam: { partials: [[1568, 1], [2352, 0.5], [3920, 0.2]], decay: 0.22, gain: 0.9, type: 'sine', drop: 1 },
  tali: { partials: [[1250, 1], [2500, 0.25]], decay: 0.06, gain: 0.7, type: 'sine', drop: 1.15 },
  khali: { partials: [[520, 1], [1040, 0.3]], decay: 0.09, gain: 0.65, type: 'triangle', drop: 1.3 },
  beat: { partials: [[950, 1]], decay: 0.03, gain: 0.32, type: 'sine', drop: 1 },
};

export class Metronome {
  readonly output: GainNode;
  private readonly voices = new VoiceSet();

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  click(kind: BeatKind, time: number): void {
    const ctx = this.ctx;
    const sound = CLICKS[kind];
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(sound.gain, time + 0.002);
    gain.gain.setTargetAtTime(0, time + 0.002, sound.decay / 3);
    gain.connect(this.output);
    const end = time + sound.decay * 2.5;
    const sources = sound.partials.map(([freq, level]) => {
      const osc = ctx.createOscillator();
      osc.type = sound.type;
      osc.frequency.setValueAtTime(freq * sound.drop, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.02);
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(g).connect(gain);
      osc.start(time);
      osc.stop(end);
      return osc;
    });
    this.voices.add({ gain, sources });
  }

  stop(time: number): void {
    this.voices.stopAll(time, 0.01);
  }
}
