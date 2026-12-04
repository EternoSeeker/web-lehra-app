import { VoiceSet, type Instrument } from './types';

/**
 * Reed banks of an Indian hand harmonium. `male` sounds at the written pitch,
 * `bass` an octave below and `female` an octave above.
 */
export type Reed = 'bass' | 'male' | 'female';
export type ReedStops = Record<Reed, boolean>;

export const REEDS: Reed[] = ['bass', 'male', 'female'];
export const DEFAULT_REEDS: ReedStops = { bass: true, male: true, female: false };

export interface ReedSpec {
  reed: Reed;
  /** Frequency ratio to the written note. */
  ratio: number;
  /** Small tuning offset between banks: real reed banks never agree exactly, which gives the harmonium its slow shimmer. */
  cents: number;
  /** Linear level, normalised so total loudness stays similar across stop combinations. */
  level: number;
  /** Time constant for the reed to speak (lower reeds are slower). */
  speak: number;
}

const BANKS: Record<Reed, Omit<ReedSpec, 'reed' | 'level'> & { weight: number }> = {
  bass: { ratio: 0.5, cents: -3, weight: 0.8, speak: 0.012 },
  male: { ratio: 1, cents: 0, weight: 1, speak: 0.007 },
  female: { ratio: 2, cents: 4, weight: 0.55, speak: 0.005 },
};

/** Which reeds sound for one key, and how loud. With no stop drawn the male reed is used. */
export function reedLayout(stops: ReedStops): ReedSpec[] {
  const on = REEDS.filter((r) => stops[r]);
  const used = on.length ? on : (['male'] as Reed[]);
  const norm = Math.sqrt(used.reduce((s, r) => s + BANKS[r].weight ** 2, 0));
  return used.map((reed) => {
    const { weight, ...rest } = BANKS[reed];
    return { reed, ...rest, level: weight / norm };
  });
}

/**
 * Harmonics of a free reed: a sawtooth (all harmonics at 1/k) with extra
 * energy around the 3rd–8th harmonic, which gives the reedy, nasal edge.
 */
export function reedHarmonics(count = 40): Float32Array {
  const imag = new Float32Array(count);
  for (let k = 1; k < count; k++) {
    imag[k] = (1 / k) * (1 + 0.45 * Math.exp(-(((k - 5) / 3) ** 2)));
  }
  return imag;
}

/** Stereo impulse response for a small, dry room: decaying noise, darker as it fades. */
type Samples = Float32Array<ArrayBuffer>;

export function roomImpulse(sampleRate: number, seconds = 1.2, seed = 7): [Samples, Samples] {
  const length = Math.max(1, Math.round(sampleRate * seconds));
  const pre = Math.round(sampleRate * 0.012);
  let s = seed >>> 0 || 1;
  const rand = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296 - 0.5;
  };
  const channels: [Samples, Samples] =[new Float32Array(length), new Float32Array(length)];
  for (const ch of channels) {
    let lp = 0;
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / sampleRate;
      // One-pole low-pass whose cutoff falls over time.
      const a = 0.25 + 0.7 * Math.exp(-t * 4);
      lp += a * (rand() - lp);
      ch[i] = lp * Math.exp(-t * 5.5);
    }
  }
  return channels;
}

const VALVE_OPEN = 0.006;
const RELEASE_TAU = 0.045;
// Matches the loudness of the earlier voice so mixer balances carry over.
const PEAK = 0.1;
const AIR_LEVEL = 0.05;
const REVERB_WET = 0.16;

/**
 * Harmonium voice, after the virtual harmonium at playthenote.com (a bright
 * sawtooth reed shaped by a band-pass "body", near-instant attack, smooth
 * release), with the parts that make a real hand harmonium recognisable:
 * selectable bass/male/female reed banks slightly out of tune with each other,
 * a little air noise from the valves, slow bellows pressure drift, the
 * resonance of the wooden box and a small room.
 */
export class Harmonium implements Instrument {
  readonly output: GainNode;
  private readonly input: GainNode;
  private readonly wave: PeriodicWave;
  private readonly noise: AudioBuffer;
  private readonly voices = new VoiceSet();
  private layout = reedLayout(DEFAULT_REEDS);

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();

    // Bellows: pressure is never perfectly steady.
    this.input = ctx.createGain();
    for (const [rate, depth] of [
      [0.23, 0.035],
      [0.41, 0.02],
    ]) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const amount = ctx.createGain();
      amount.gain.value = depth;
      lfo.connect(amount).connect(this.input.gain);
      lfo.start();
    }

    // Body: cut rumble, warm wooden box, nasal reed band, soften the top.
    const chain: BiquadFilterNode[] = [
      this.biquad('highpass', 65, 0.7),
      this.biquad('peaking', 260, 1, 2.5),
      this.biquad('peaking', 1400, 1.3, 4.5),
      this.biquad('lowpass', 5200, 0.6),
    ];
    let node: AudioNode = this.input;
    for (const f of chain) node = node.connect(f);
    const body = chain[chain.length - 1];
    body.connect(this.output);

    const room = ctx.createConvolver();
    const [l, r] = roomImpulse(ctx.sampleRate);
    const ir = ctx.createBuffer(2, l.length, ctx.sampleRate);
    ir.copyToChannel(l, 0);
    ir.copyToChannel(r, 1);
    room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = REVERB_WET;
    body.connect(room).connect(wet).connect(this.output);

    this.wave = ctx.createPeriodicWave(new Float32Array(40), reedHarmonics(40));

    const n = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  }

  private biquad(type: BiquadFilterType, freq: number, q: number, gain = 0): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.gain.value = gain;
    return f;
  }

  load(): void {}

  /** Choose which reed banks sound; applies from the next note. */
  setReeds(stops: ReedStops): void {
    this.layout = reedLayout(stops);
  }

  noteOn(freq: number, time: number, duration: number, velocity = 1): void {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.input);

    // The key opens a valve almost instantly; each reed then takes a moment to speak.
    const peak = PEAK * velocity;
    const releaseAt = Math.max(time + VALVE_OPEN, time + duration);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peak, time + VALVE_OPEN);
    gain.gain.setValueAtTime(peak, releaseAt);
    gain.gain.setTargetAtTime(0, releaseAt, RELEASE_TAU);
    const end = releaseAt + RELEASE_TAU * 9;

    const sources: AudioScheduledSourceNode[] = [];
    for (const reed of this.layout) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.wave);
      osc.frequency.value = freq * reed.ratio;
      osc.detune.value = reed.cents;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, time);
      g.gain.setTargetAtTime(reed.level, time, reed.speak);
      osc.connect(g).connect(gain);
      osc.start(time);
      osc.stop(end);
      sources.push(osc);
    }

    // Air rushing past the reeds, mostly audible at the start of a note.
    const air = ctx.createBufferSource();
    air.buffer = this.noise;
    air.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = Math.min(6000, freq * 6);
    band.Q.value = 0.9;
    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(AIR_LEVEL * 2.5, time);
    airGain.gain.setTargetAtTime(AIR_LEVEL, time, 0.04);
    air.connect(band).connect(airGain).connect(gain);
    air.start(time, Math.random() * 0.9);
    air.stop(end);
    sources.push(air);

    this.voices.add({ gain, sources });
  }

  stop(time: number, fadeSeconds = 0.08): void {
    this.voices.stopAll(time, fadeSeconds);
  }
}
