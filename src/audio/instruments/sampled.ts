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
const RELEASE_TAU: Record<SampledInstrumentId, number> = { violin: 0.06, sitar: 0.18, flute: 0.05, piano: 0.12 };
// The same level and room as the recorded harmonium.
const PEAK = 0.72;
const WET = 0.09;
const SINGLE_REED = reedLayout({ bass: false, male: true, female: false });
/** Longest crossfade between two notes of one bow stroke. */
const SLUR_SECONDS = 0.045;
/** A slurred note starts this far into its recording: past the attack, vibrato going. */
const SLUR_INTO = 0.35;

export interface PlayedNote {
  /** When its length is up. */
  end: number;
  freq: number;
}

/**
 * Whether a note carries on the bow stroke of the one before: it starts exactly
 * where that one ends and is another pitch. A repeated note has a short gap
 * before it, so it gets a new stroke.
 */
export function slursFrom(previous: PlayedNote | null, time: number, freq: number): boolean {
  return previous !== null && Math.abs(time - previous.end) < 0.005 && Math.abs(freq / previous.freq - 1) > 0.01;
}

/** Equal-power fade, so the level holds while two recordings cross. */
function fadeCurve(from: number, to: number): Float32Array {
  return Float32Array.from({ length: 33 }, (_, i) => {
    const angle = (i / 32) * (Math.PI / 2);
    return from * Math.cos(angle) + to * Math.sin(angle);
  });
}

/**
 * Violin, sitar, flute and piano, played from recordings. The violin joins notes that
 * run into each other, as one bow stroke. A note whose recording has not arrived
 * is played by the harmonium's synthesized voice.
 */
export class SampledInstrument implements Instrument {
  readonly output: GainNode;
  private readonly input: BiquadFilterNode;
  private readonly bank: SampleBank<AudioBuffer>;
  private readonly voices = new VoiceSet();
  private id: SampledInstrumentId = 'violin';
  /** The violin note last scheduled, which the next one may slur from. */
  private last: (PlayedNote & { gain: GainNode; source: AudioBufferSourceNode; peak: number }) | null = null;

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
    const { sample, path, rate } = pickInstrumentSample(this.id, freq);
    const buffer = this.bank.get(path);
    if (!buffer) {
      this.last = null;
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
    const slurred = this.id === 'violin' && slursFrom(this.last, time, freq);
    if (slurred) {
      // Both notes are scheduled ahead of time, so the earlier one's release can
      // still be swapped for a crossfade into this one.
      const previous = this.last!;
      const fade = Math.min(SLUR_SECONDS, duration / 2);
      previous.gain.gain.cancelScheduledValues(previous.end);
      previous.gain.gain.setValueCurveAtTime(fadeCurve(previous.peak, 0), previous.end, fade);
      previous.source.stop(previous.end + fade);
      gain.gain.setValueCurveAtTime(fadeCurve(0, peak), time, fade);
    } else {
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(peak, time + ATTACK);
    }
    gain.gain.setValueAtTime(peak, releaseAt);
    gain.gain.setTargetAtTime(0, releaseAt, tau);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (sample.loopStart !== undefined && sample.loopEnd !== undefined) {
      source.loop = true;
      source.loopStart = sample.loopStart;
      source.loopEnd = sample.loopEnd;
    }
    source.playbackRate.value = rate;
    source.connect(gain);
    source.start(time, slurred ? SLUR_INTO : 0);
    source.stop(releaseAt + tau * 9);
    this.voices.add({ gain, sources: [source] });
    this.last = this.id === 'violin' ? { end: releaseAt, freq, gain, source, peak } : null;
  }

  stop(time: number, fadeSeconds = 0.08): void {
    this.last = null;
    this.voices.stopAll(time, fadeSeconds);
    this.fallback.stop(time, fadeSeconds);
  }

  private async fetchSample(path: string): Promise<AudioBuffer> {
    const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return this.ctx.decodeAudioData(await res.arrayBuffer());
  }
}
