import { bellowsGain, type KeyPress } from '../harmoniumPhrasing';
import { HARMONIUM_DIR, pickSample } from '../samples/harmoniumSamples';
import { SampleBank } from '../samples/sampleBank';
import { VoiceSet, type Instrument } from './types';

/**
 * Reed banks of an Indian hand harmonium. `male` sounds at the written pitch,
 * `bass` an octave below and `female` an octave above.
 */
export type Reed = 'bass' | 'male' | 'female';
export type ReedStops = Record<Reed, boolean>;

/** What is actually sounding; the synth covers for samples that are loading or missing. */
export type LehraSource = 'loading' | 'recorded' | 'fallback';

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
// Brings the samples (-20 dB RMS) level with the synthesized voice.
const SAMPLE_PEAK = 0.72;
const SAMPLE_RELEASE_TAU = 0.05;
/** A joined key starts this far into its recording at most, past the reed's onset. */
const JOINED_FROM = 0.15;
/** Points per matra at which the bellows' pressure is set. */
const BELLOWS_STEPS = 8;
// The recordings already carry their own box and some room.
const SAMPLE_WET = 0.09;

/** The sample files needed to play these notes with the drawn reeds. */
export function samplesFor(freqs: number[], layout: ReedSpec[]): string[] {
  return [...new Set(freqs.flatMap((f) => layout.map((r) => pickSample(f * r.ratio).sample.file)))];
}

/**
 * The lehra's harmonium. Each reed plays a recording of that key (see
 * `harmoniumSamples.ts`). A synthesized voice plays any note whose recordings
 * have not arrived.
 *
 * The synthesized voice is after the virtual harmonium at playthenote.com (a bright
 * sawtooth reed shaped by a band-pass "body", near-instant attack, smooth
 * release), with the parts that make a real hand harmonium recognisable:
 * selectable bass/male/female reed banks slightly out of tune with each other,
 * a little air noise from the valves, slow bellows pressure drift, the
 * resonance of the wooden box and a small room.
 */
export class Harmonium implements Instrument {
  readonly output: GainNode;
  private readonly input: GainNode;
  private readonly sampleInput: BiquadFilterNode;
  private readonly bank: SampleBank<AudioBuffer>;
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
    room.connect(this.output);
    const send = (from: AudioNode, level: number) => {
      const wet = ctx.createGain();
      wet.gain.value = level;
      from.connect(wet).connect(room);
    };
    send(body, REVERB_WET);

    // Samples need only rumble removed, and the top softened for notes raised far.
    this.sampleInput = this.biquad('highpass', 45, 0.7);
    const soften = this.biquad('lowpass', 8500, 0.5);
    this.sampleInput.connect(soften).connect(this.output);
    send(soften, SAMPLE_WET);
    this.bank = new SampleBank((file) => this.fetchSample(file));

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

  /** Fetch the recordings for the notes about to be played. */
  prepare(freqs: number[]): void {
    this.bank.want(samplesFor(freqs, this.layout));
  }

  retry(): void {
    this.bank.retry();
  }

  get source(): LehraSource {
    const status = this.bank.status;
    return status === 'ready' ? 'recorded' : status === 'failed' ? 'fallback' : 'loading';
  }

  noteOn(freq: number, time: number, duration: number, velocity = 1): void {
    this.press(freq, time, { hold: duration, attack: VALVE_OPEN, release: SAMPLE_RELEASE_TAU, joined: false, velocity });
  }

  /** Play one key, fingered as the melody around it asks (see `harmoniumPhrasing.ts`). */
  press(freq: number, time: number, key: KeyPress): void {
    const reeds = this.recordings(freq);
    if (reeds) this.playRecorded(reeds, time, key);
    else this.playSynth(freq, time, key.hold, key.velocity);
  }

  /** Work the bellows through the matra that starts at `time`, `matra` matras after the first sam. */
  pump(matra: number, time: number, spb: number): void {
    const level = this.output.gain;
    level.setValueAtTime(bellowsGain(matra), time);
    for (let i = 1; i <= BELLOWS_STEPS; i++) {
      level.linearRampToValueAtTime(bellowsGain(matra + i / BELLOWS_STEPS), time + (i / BELLOWS_STEPS) * spb);
    }
  }

  /** A loaded recording for every drawn reed, or null if any is still missing. */
  private recordings(freq: number) {
    const found = [];
    for (const reed of this.layout) {
      const { sample, rate } = pickSample(freq * reed.ratio);
      const buffer = this.bank.get(sample.file);
      if (!buffer) return null;
      found.push({ reed, sample, buffer, rate: rate * 2 ** (reed.cents / 1200) });
    }
    return found;
  }

  private async fetchSample(file: string): Promise<AudioBuffer> {
    const res = await fetch(`${import.meta.env.BASE_URL}${HARMONIUM_DIR}/${file}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return this.ctx.decodeAudioData(await res.arrayBuffer());
  }

  /** Gain for one key: opens quickly, holds, and closes after `duration`. */
  private key(to: AudioNode, peak: number, time: number, duration: number, releaseTau: number, attack = VALVE_OPEN) {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(to);
    const releaseAt = Math.max(time + attack, time + duration);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peak, time + attack);
    gain.gain.setValueAtTime(peak, releaseAt);
    gain.gain.setTargetAtTime(0, releaseAt, releaseTau);
    return { gain, end: releaseAt + releaseTau * 9 };
  }

  private playRecorded(
    reeds: NonNullable<ReturnType<Harmonium['recordings']>>,
    time: number,
    { hold, attack, release, joined, velocity }: KeyPress,
  ): void {
    const { gain, end } = this.key(this.sampleInput, SAMPLE_PEAK * velocity, time, hold, release, attack);
    const sources = reeds.map(({ reed, sample, buffer, rate }) => {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = sample.loopStart;
      source.loopEnd = sample.loopEnd;
      source.playbackRate.value = rate;
      const level = this.ctx.createGain();
      level.gain.value = reed.level;
      source.connect(level).connect(gain);
      source.start(time, joined ? Math.min(JOINED_FROM, sample.loopStart) : 0);
      source.stop(end);
      return source;
    });
    this.voices.add({ gain, sources });
  }

  /** The synthesized voice. It also stands in for other instruments' missing recordings. */
  playSynth(freq: number, time: number, duration: number, velocity: number, layout = this.layout): void {
    const ctx = this.ctx;
    // The key opens a valve almost instantly; each reed then takes a moment to speak.
    const { gain, end } = this.key(this.input, PEAK * velocity, time, duration, RELEASE_TAU);

    const sources: AudioScheduledSourceNode[] = [];
    for (const reed of layout) {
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
    this.output.gain.cancelScheduledValues(time);
    this.output.gain.setTargetAtTime(1, time, 0.02);
  }
}
