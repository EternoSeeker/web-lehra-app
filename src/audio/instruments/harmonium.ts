import { VoiceSet, type Instrument } from './types';

const ATTACK = 0.035;
const RELEASE_TAU = 0.035;
const PEAK = 0.2;

/**
 * Harmonium-like voice: a reed waveform (all harmonics, slightly bright odd
 * ones) played by two reeds a few cents apart plus a quieter reed an octave
 * below, through a gentle low-pass filter.
 */
export class Harmonium implements Instrument {
  readonly output: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly wave: PeriodicWave;
  private readonly voices = new VoiceSet();

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 3200;
    this.filter.Q.value = 0.6;
    this.filter.connect(this.output);

    const n = 28;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) imag[k] = (k % 2 ? 1 : 0.55) / k ** 0.8;
    this.wave = ctx.createPeriodicWave(real, imag);
  }

  load(): void {}

  noteOn(freq: number, time: number, duration: number, velocity = 1): void {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.filter);

    const peak = PEAK * velocity;
    const releaseAt = Math.max(time + ATTACK, time + duration);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peak, time + ATTACK);
    gain.gain.setValueAtTime(peak, releaseAt);
    gain.gain.setTargetAtTime(0, releaseAt, RELEASE_TAU);
    const end = releaseAt + RELEASE_TAU * 8;

    const reeds: [number, number][] = [
      [freq * 2 ** (-3 / 1200), 0.5],
      [freq * 2 ** (3 / 1200), 0.5],
      [freq / 2, 0.3],
    ];
    const sources = reeds.map(([f, level]) => {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.wave);
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(g).connect(gain);
      osc.start(time);
      osc.stop(end);
      return osc;
    });
    this.voices.add({ gain, sources });
  }

  stop(time: number, fadeSeconds = 0.08): void {
    this.voices.stopAll(time, fadeSeconds);
  }
}
