import {
  instrumentFiles,
  pickInstrumentSample,
  type SampledInstrumentId,
} from '../samples/instrumentSamples';
import { SampleBank } from '../samples/sampleBank';
import { reedLayout, roomImpulse, type Harmonium, type LehraSource } from './harmonium';
import { VoiceSet, type Instrument } from './types';

const ATTACK = 0.006;
/** Time constant with which a note dies after its length. Sitar and piano ring on a little. */
const RELEASE_TAU: Record<SampledInstrumentId, number> = { sitar: 0.18, piano: 0.12 };
// The same level and room as the recorded harmonium.
const PEAK = 0.72;
const WET = 0.09;
const SINGLE_REED = reedLayout({ bass: false, male: true, female: false });
/**
 * Sitar and piano, played from recordings. A note whose recording has not arrived
 * is played by the harmonium's synthesized voice.
 */
export class SampledInstrument implements Instrument {
  readonly output: GainNode;
  private readonly input: BiquadFilterNode;
  private readonly bank: SampleBank<AudioBuffer>;
  private readonly voices = new VoiceSet();
  private id: SampledInstrumentId = 'sitar';

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly fallback: Harmonium,
  ) {
    this.output = ctx.createGain();
    this.input = ctx.createBiquadFilter();
    this.input.type = 'highpass';
    this.input.frequency.value = 45;
    this.input.connect(this.output);

    const room = ctx.createConvolver();
    const [l, r] = roomImpulse(ctx.sampleRate);
    const ir = ctx.createBuffer(2, l.length, ctx.sampleRate);
    ir.copyToChannel(l, 0);
    ir.copyToChannel(r, 1);
    room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = WET;
    this.input.connect(wet).connect(room).connect(this.output);

    this.bank = new SampleBank((path) => this.fetchSample(path));
  }

  load(): void {}

  setInstrument(id: SampledInstrumentId): void {
    this.id = id;
  }

  /** Fetch the recordings for the notes about to be played. */
  prepare(freqs: number[]): void {
    this.bank.want(instrumentFiles(this.id, freqs));
  }

  retry(): void {
    this.bank.retry();
  }

  get source(): LehraSource {
    const status = this.bank.status;
    return status === 'ready' ? 'recorded' : status === 'failed' ? 'fallback' : 'loading';
  }

  noteOn(freq: number, time: number, duration: number, velocity = 1): void {
    const { path, rate } = pickInstrumentSample(this.id, freq);
    const buffer = this.bank.get(path);
    if (!buffer) {
      this.fallback.playSynth(freq, time, duration, velocity, SINGLE_REED);
      return;
    }
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.input);
    const tau = RELEASE_TAU[this.id];
    const releaseAt = Math.max(time + ATTACK, time + duration);
    const peak = PEAK * velocity;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peak, time + ATTACK);
    gain.gain.setValueAtTime(peak, releaseAt);
    gain.gain.setTargetAtTime(0, releaseAt, tau);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(gain);
    source.start(time);
    source.stop(releaseAt + tau * 9);
    this.voices.add({ gain, sources: [source] });
  }

  stop(time: number, fadeSeconds = 0.08): void {
    this.voices.stopAll(time, fadeSeconds);
    this.fallback.stop(time, fadeSeconds);
  }

  private async fetchSample(path: string): Promise<AudioBuffer> {
    const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return this.ctx.decodeAudioData(await res.arrayBuffer());
  }
}
