import {
  bodyFilter,
  decoderDelay,
  glidesFor,
  inStep,
  leadIn,
  pickGlide,
  SARANGI_DIR,
  SARANGI_SA,
  sarangiFiles,
  steadyNote,
  tarabImpulse,
  type Glide,
} from '../samples/sarangiSamples';
import { SampleBank } from '../samples/sampleBank';
import { reedLayout, roomImpulse, type Harmonium, type LehraSource } from './harmonium';
import { VoiceSet, type Voice } from './types';

// About as loud as the harmonium and the sitar.
const PEAK = 0.75;
/** The room, about 20 dB under the direct sound, and the ring of the sympathetic strings, about 25. */
const ROOM = 0.0056;
const TARAB = 0.32;
/** Crossfade where one recording carries on from another. */
const FADE = 0.06;
/** Time for the bow to speak on a note that starts from silence. */
const BOW_ATTACK = 0.035;
/** After a slide, how much of its own new note is heard before the steady one takes over. */
const SETTLE = 0.1;
/** Notes shorter than this stay on the slide's own recording. */
const STEADY_FROM = 0.3;
const RELEASE_TAU = 0.07;
/** Seconds of sound compared when joining. */
const COMPARE = 0.05;
const SINGLE_REED = reedLayout({ bass: false, male: true, female: false });

interface Recording {
  buffer: AudioBuffer;
  data: Float32Array;
  /** Where the sound begins. */
  delay: number;
}

/** A recording being bowed: enough to know what is heard at any moment. */
interface Bowed extends Voice {
  recording: Recording;
  /** Where in the recording it started, and when. */
  from: number;
  start: number;
  rate: number;
  fadeIn: number;
  fadeOut?: { time: number; length: number };
  loop?: { start: number; end: number };
}

export interface BowedNote {
  semitones: number;
  time: number;
  /** Seconds until the next note, and the length of the one before. */
  length: number;
  previousLength: number;
  next: { semitones: number; length: number };
}

/**
 * The sarangi. Unlike the other instruments it does not strike separate notes: the
 * bow keeps sounding, and each note is reached by a real recorded slide (or change of
 * bow) from the one before. So it needs to know each note's neighbours, and starts
 * moving to a note shortly before its beat. The recordings' overtones all swing in
 * the same pattern, so lining up one cycle (`inStep`) makes a join seamless.
 */
export class Sarangi {
  readonly output: GainNode;
  private readonly input: ConvolverNode;
  private readonly room: ConvolverNode;
  private readonly bank: SampleBank<Recording>;
  private readonly voices = new VoiceSet();
  private bowed: Bowed[] = [];
  private turn = 0;
  private rate = 0;
  private readonly impulse: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
  private tuning: ReturnType<typeof setTimeout> | undefined;
  /** The swara being held, or about to be. */
  target: number | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly fallback: Harmonium,
  ) {
    this.output = ctx.createGain();
    this.input = ctx.createConvolver();
    this.input.normalize = false;
    // Nothing it plays lies below 190 Hz; and the top gets back what the joins and the MP3s take.
    const low = this.biquad('highpass', 150);
    const top = this.biquad('highshelf', 5000, 4);
    this.input.connect(low).connect(top).connect(this.output);
    this.room = ctx.createConvolver();
    this.room.normalize = false;
    top.connect(this.room).connect(this.output);
    this.impulse = roomImpulse(ctx.sampleRate);
    this.bank = new SampleBank((path) => this.fetchSample(path));
  }

  private biquad(type: BiquadFilterType, freq: number, gain = 0): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.gain.value = gain;
    return f;
  }

  /** Fetch what a melody needs, and tune the body and the sympathetic strings to Sa. */
  prepare(melodies: number[][], saHz: number): void {
    this.bank.want([...new Set(melodies.flatMap(sarangiFiles))]);
    const rate = saHz / SARANGI_SA;
    if (rate === this.rate) return;
    // Later changes wait for a fine-tuning slider to come to rest.
    clearTimeout(this.tuning);
    if (!this.rate) this.tune(saHz);
    else this.tuning = setTimeout(() => this.tune(saHz), 120);
    this.rate = rate;
  }

  private tune(saHz: number): void {
    const { ctx } = this;
    const fir = bodyFilter(saHz / SARANGI_SA, ctx.sampleRate);
    const body = ctx.createBuffer(1, fir.length, ctx.sampleRate);
    body.copyToChannel(fir, 0);
    this.input.buffer = body;

    const strings = tarabImpulse(ctx.sampleRate, saHz);
    const ir = ctx.createBuffer(2, strings[0].length, ctx.sampleRate);
    strings.forEach((string, channel) => {
      const room = this.impulse[channel];
      ir.copyToChannel(string.map((v, i) => v * TARAB + (room[i] ?? 0) * ROOM) as Float32Array<ArrayBuffer>, channel);
    });
    this.room.buffer = ir;
  }

  retry(): void {
    this.bank.retry();
  }

  get source(): LehraSource {
    const status = this.bank.status;
    return status === 'ready' ? 'recorded' : status === 'failed' ? 'fallback' : 'loading';
  }

  /** Move to a note, or begin on it if nothing is sounding. Notes must be given in order. */
  play(note: BowedNote, saHz: number): void {
    const rate = saHz / SARANGI_SA;
    const from = this.target;
    this.target = note.semitones;
    const steady = this.recording(steadyNote(note.semitones)?.file);
    const glide = from === null || !this.bowed.length ? undefined : this.glide(from, note.semitones, note.previousLength, note.length, rate);
    const slide = this.recording(glide?.file);
    const leave = note.time + note.length - this.leaveEarly(note, rate);

    if (glide && slide) {
      const lead = leadIn(glide, note.previousLength, rate);
      const join = Math.max(this.ctx.currentTime + 0.005, note.time - lead);
      const fade = Math.min(FADE, lead * 0.6, note.length * 0.3);
      const voice = this.bow(slide, glide.at - (note.time - join) * rate, join, rate, fade, from!);
      this.settle(voice, glide, note, steady, leave, rate);
    } else if (steady) {
      // From silence, or a step nobody recorded: a fresh bow on the new note.
      const fresh = glidesFor(note.semitones, note.semitones)[0];
      const stroke = this.recording(fresh?.file);
      const time = Math.max(this.ctx.currentTime + 0.005, note.time - BOW_ATTACK / 2);
      if (fresh && stroke) this.settle(this.bow(stroke, fresh.at, time, rate, BOW_ATTACK, null), fresh, note, steady, leave, rate);
      else this.hold(steady, note.semitones, time, rate, BOW_ATTACK, null);
    } else {
      this.fadeOut(note.time, 0.03);
      this.bowed = [];
      this.fallback.playSynth(saHz * 2 ** (note.semitones / 12), note.time, note.length, 1, SINGLE_REED);
    }
  }

  /** Keep the current note going for as long as needed, then lift the bow at `time`. */
  release(time: number): void {
    const last = this.bowed[this.bowed.length - 1];
    const steady = this.recording(this.target === null ? undefined : steadyNote(this.target)?.file);
    if (last && !last.loop && steady) {
      const runsOut = last.start + (last.recording.data.length / last.recording.buffer.sampleRate - last.from) / last.rate;
      if (runsOut < time + 0.4) {
        const at = Math.max(this.ctx.currentTime + 0.005, last.start + last.fadeIn, runsOut - 0.12 - FADE);
        this.hold(steady, this.target!, at, last.rate, FADE, this.target);
      }
    }
    for (const v of this.bowed) {
      v.gain.gain.setTargetAtTime(0, time, RELEASE_TAU);
      v.sources[0].stop(time + RELEASE_TAU * 9);
    }
    this.bowed = [];
    this.target = null;
  }

  stop(time: number, fadeSeconds = 0.12): void {
    this.voices.stopAll(time, fadeSeconds);
    this.fallback.stop(time, fadeSeconds);
    this.bowed = [];
    this.target = null;
  }

  private glide(from: number, to: number, previous: number, length: number, rate: number): Glide | undefined {
    return pickGlide(glidesFor(from, to), previous, length, rate, this.turn++);
  }

  /** How long before the next note the bow will start towards it, at most. */
  private leaveEarly(note: BowedNote, rate: number): number {
    const options = glidesFor(note.semitones, note.next.semitones);
    return Math.max(0, ...options.map((g) => leadIn(g, note.length, rate)));
  }

  /** Pass from a slide's own new note to the steady one, if the note is long enough. */
  private settle(slide: Bowed, glide: Glide, note: BowedNote, steady: Recording | undefined, leave: number, rate: number): void {
    if (!steady) return;
    const runsOut = slide.start + (glide.seconds - 0.03 - slide.from) / rate;
    const ready = note.time + (glide.after + SETTLE) / rate;
    const at = Math.min(ready, runsOut - FADE);
    const worthIt = note.length >= STEADY_FROM && at + 2 * FADE < leave;
    if (worthIt || runsOut < leave + FADE) this.hold(steady, note.semitones, at, rate, FADE, note.semitones);
  }

  /** The steady note, looping, joined to whatever is sounding. */
  private hold(steady: Recording, semitones: number, time: number, rate: number, fade: number, same: number | null): void {
    const { loopStart, loopEnd } = steadyNote(semitones)!;
    // Somewhere new in the loop each time, with room to line up the join
    const from = loopStart + (0.15 + 0.6 * ((this.turn * 0.381966) % 1)) * (loopEnd - loopStart);
    this.bow(steady, from, time, rate, fade, same, { start: loopStart, end: loopEnd });
  }

  /**
   * Start a recording at `from` seconds into it, fading over from what is sounding. When
   * that holds swara `same` at this moment, the two are lined up to carry on in step.
   */
  private bow(recording: Recording, from: number, time: number, rate: number, fade: number, same: number | null, loop?: Bowed['loop']): Bowed {
    const { ctx } = this;
    const rateHz = recording.buffer.sampleRate;
    // Anything that was to start later has been overtaken.
    const before = this.bowed.filter((v) => v.start < time - 0.001);
    for (const v of this.bowed) if (!before.includes(v)) this.cut(v, time);
    this.bowed = before;

    let start = Math.max(0, from);
    const last = before[before.length - 1];
    if (last && same !== null && Math.abs(last.rate / rate - 1) < 1e-6) {
      const cycle = rateHz / (SARANGI_SA * 2 ** (same / 12));
      const at = (s: number, r: Recording) => Math.round((s + r.delay) * rateHz);
      start += inStep(last.recording.data, at(this.position(last, time), last.recording), recording.data, at(start, recording), cycle, COMPARE * rateHz) / rateHz;
    }
    this.fadeOut(time, fade);

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(PEAK, time + fade);
    gain.connect(this.input);
    const source = ctx.createBufferSource();
    source.buffer = recording.buffer;
    source.playbackRate.value = rate;
    if (loop) {
      source.loop = true;
      source.loopStart = loop.start + recording.delay;
      source.loopEnd = loop.end + recording.delay;
    }
    source.connect(gain);
    source.start(time, start + recording.delay);
    const voice: Bowed = { gain, sources: [source], recording, from: start, start: time, rate, fadeIn: fade, loop };
    this.voices.add(voice);
    this.bowed.push(voice);
    return voice;
  }

  /** Where in its recording a voice is at `time`. */
  private position(v: Bowed, time: number): number {
    const at = v.from + (time - v.start) * v.rate;
    if (!v.loop || at < v.loop.end) return at;
    return v.loop.start + ((at - v.loop.start) % (v.loop.end - v.loop.start));
  }

  /** Level of a voice at `time`, before any fade-out. */
  private level(v: Bowed, time: number): number {
    return PEAK * Math.min(1, Math.max(0, (time - v.start) / v.fadeIn));
  }

  /** Fade what is sounding at `time` down to nothing. */
  private fadeOut(time: number, fade: number): void {
    for (const v of this.bowed) {
      if (v.fadeOut && v.fadeOut.time < time) continue; // already on its way out
      v.gain.gain.cancelScheduledValues(time);
      // A fade-in cut short has lost its end point, so give it a new one.
      if (time < v.start + v.fadeIn) v.gain.gain.linearRampToValueAtTime(this.level(v, time), time);
      else v.gain.gain.setValueAtTime(PEAK, time);
      v.gain.gain.linearRampToValueAtTime(0, time + fade);
      v.sources[0].stop(time + fade + 0.02);
      v.fadeOut = { time, length: fade };
    }
    this.bowed = this.bowed.filter((v) => v.fadeOut!.time + v.fadeOut!.length > time - 1);
  }

  private cut(v: Bowed, time: number): void {
    v.gain.gain.cancelScheduledValues(0);
    v.gain.gain.value = 0;
    v.sources[0].stop(time);
  }

  private recording(file: string | undefined): Recording | undefined {
    return file === undefined ? undefined : this.bank.get(`${SARANGI_DIR}/${file}`);
  }

  private async fetchSample(path: string): Promise<Recording> {
    const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
    const data = buffer.getChannelData(0);
    return { buffer, data, delay: decoderDelay(data, buffer.sampleRate) };
  }
}
