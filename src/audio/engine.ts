import type { Lehra, Taal } from '../data/types';
import { accentSam } from './accent';
import { countInBeats, isClosingSam, trainerBpm, type StopAfter, type TrainerPlan } from '../music/practice';
import { BOLS, matraWeight } from '../music/bols';
import { compileLehra, type NoteEvent } from '../music/sequence';
import { swaraFrequency, tablaSaFrequency, tanpuraSaFrequency } from '../music/swara';
import { beatInfo } from '../music/taal';
import { Harmonium, type HarmoniumSound, type LehraSource, type ReedStops } from './instruments/harmonium';
import { Metronome } from './instruments/metronome';
import { TanpuraPlayer, TanpuraStrings, type Pluck, type TanpuraFirst } from './instruments/tanpura';
import { SampledInstrument } from './instruments/sampled';
import { Tabla, TablaSamples, type TablaSource } from './instruments/tabla';
import { RecordedTanpura } from './instruments/tanpuraRecorded';
import type { Instrument } from './instruments/types';
import { Mixer, type Volumes } from './mixer';
import type { LehraInstrument } from './samples/instrumentSamples';
import { pickRecording } from './samples/tanpuraRecordings';
import { Scheduler, type ScheduledBeat } from './scheduler';
import { Ticker } from './ticker';

export interface EngineConfig {
  taal: Taal;
  lehra: Lehra;
  instrument: LehraInstrument;
  bpm: number;
  saHz: number;
  saIndex: number;
  fineCents: number;
  lehraOn: boolean;
  metronomeOn: boolean;
  tablaOn: boolean;
  tanpuraOn: boolean;
  tanpuraSound: TanpuraSound;
  tanpuraFirst: TanpuraFirst;
  tanpuraRound: number;
  reeds: ReedStops;
  harmoniumSound: HarmoniumSound;
  /** Click through one vibhag before the first sam. */
  countIn: boolean;
  stopAfter: StopAfter;
  volumes: Volumes;
}

export type TanpuraSound = 'plucked' | 'recorded';

/**
 * What is sounding: `fallback` means the plucked strings replaced a missing
 * recording; `failed` means there is nothing to play.
 */
export type TanpuraSource = 'plucked' | 'loading' | 'recorded' | 'fallback' | 'failed';

/** What the display needs, sampled on every animation frame. */
export interface Frame {
  beat: ScheduledBeat | null;
  pluck: Pluck | null;
  tanpuraSource: TanpuraSource;
  lehraSource: LehraSource;
  tablaSource: TablaSource;
  /** Seconds played in this session (accumulates across Play/Stop). */
  practiceSeconds: number;
  /** The count being heard before the first sam (1, 2, …), otherwise null. */
  countIn: number | null;
  /** Whether the laya trainer is setting the tempo. */
  training: boolean;
}

const START_DELAY = 0.08;
/** Seconds of silence between two strikes of the same swara. */
const RESTRIKE_GAP = 0.07;
/** Shortest time the closing sam is held when stopping on sam. */
const CLOSING_SECONDS = 1.2;
/** Time left for the last note to die away before playback ends. */
const CLOSING_TAIL = 0.3;

/**
 * Owns the AudioContext and everything that makes sound. The lehra and the
 * metronome share one beat scheduler so they cannot drift apart; the tanpura
 * runs on its own slow cycle. The AudioContext is created on the first user
 * gesture (`unlock`), as browsers require.
 */
export class LehraEngine {
  private ctx: AudioContext | null = null;
  private mixer!: Mixer;
  private harmonium!: Harmonium;
  private sampled!: SampledInstrument;
  /** Whichever of the two plays the lehra. */
  private lehraVoice!: Instrument;
  private metronome!: Metronome;
  /** Both lehra voices pass through this, which lifts them on sam. */
  private lehraAccent!: GainNode;
  private tabla!: Tabla;
  private readonly tablaSamples = new TablaSamples();
  private tanpuraStrings!: TanpuraStrings;
  private tanpura!: TanpuraPlayer;
  private recorded!: RecordedTanpura;
  /** Recordings that failed to load since the tanpura was switched on. */
  private readonly missing = new Set<string>();
  private tanpuraSource: TanpuraSource = 'plucked';
  private scheduler!: Scheduler;
  private readonly ticker: Ticker;
  private config: EngineConfig;
  private compiled: NoteEvent[][];
  /** The first sam, moved forward by a practice-timer reset. */
  private playStart = 0;
  private practiced = 0;
  /** The first sam of this run, which "stop after N minutes" counts from. */
  private runStart = 0;
  private counting: { from: number; spb: number; beats: number } | null = null;
  private trainer: TrainerPlan | null = null;
  /** Set once the closing sam is scheduled. */
  private closing: { sam: number; end: number } | null = null;
  playing = false;
  /** Called when playback ends by itself, on a closing sam. */
  onFinish: (() => void) | null = null;

  constructor(config: EngineConfig) {
    this.config = config;
    this.compiled = compileLehra(config.lehra);
    this.ticker = new Ticker(this.onTick);
    if (config.tablaOn) this.tablaSamples.load();
  }

  /** Create or resume the AudioContext. Call from a click or key handler. */
  unlock(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.mixer = new Mixer(ctx);
      this.lehraAccent = ctx.createGain();
      this.lehraAccent.connect(this.mixer.channels.lehra);
      this.harmonium = new Harmonium(ctx);
      this.harmonium.output.connect(this.lehraAccent);
      this.sampled = new SampledInstrument(ctx, this.harmonium);
      this.sampled.output.connect(this.lehraAccent);
      this.lehraVoice = this.harmonium;
      this.metronome = new Metronome(ctx);
      this.metronome.output.connect(this.mixer.channels.metronome);
      this.tabla = new Tabla(ctx, this.tablaSamples);
      this.tabla.output.connect(this.mixer.channels.tabla);
      const refresh = () => this.applyConfig(this.config, this.config);
      this.tanpuraStrings = new TanpuraStrings(ctx, refresh);
      this.tanpuraStrings.output.connect(this.mixer.channels.tanpura);
      this.tanpura = new TanpuraPlayer(this.tanpuraStrings);
      this.recorded = new RecordedTanpura(
        ctx,
        (choice) => {
          this.missing.add(choice.url);
          refresh();
        },
        refresh,
      );
      this.recorded.output.connect(this.mixer.channels.tanpura);
      this.scheduler = new Scheduler({
        getTime: () => ctx.currentTime,
        onBeat: this.onBeat,
        bpmFor: (_index, cycle) => (this.trainer ? trainerBpm(this.trainer, cycle) : undefined),
        bpm: this.config.bpm,
        matras: this.config.taal.matras,
      });
      this.applyConfig(this.config, null);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** Start from sam, after the count-in if chosen. With a `trainer`, it sets the tempo. */
  play(trainer: TrainerPlan | null = null): void {
    const ctx = this.unlock();
    const { taal, countIn } = this.config;
    const bpm = trainer?.start ?? this.config.bpm;
    this.trainer = trainer;
    this.closing = null;
    this.scheduler.setBpm(bpm);
    this.scheduler.setMatras(taal.matras);
    this.harmonium.retry();
    this.sampled.retry();
    this.tablaSamples.retry();
    let sam = ctx.currentTime + START_DELAY;
    this.counting = null;
    if (countIn) {
      const beats = countInBeats(taal);
      this.counting = { from: sam, spb: 60 / bpm, beats };
      for (let i = 0; i < beats; i++) this.metronome.click('tali', sam + (i * 60) / bpm);
      sam += (beats * 60) / bpm;
    }
    this.playStart = this.runStart = sam;
    this.playing = true;
    this.scheduler.start(sam);
    this.syncTicker();
  }

  /** Hand the tempo back to the tempo setting; playback carries on. */
  stopTrainer(): void {
    this.trainer = null;
  }

  stop(): void {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime;
    this.practiced += Math.max(0, Math.min(now, this.closing?.sam ?? now) - this.playStart);
    this.trainer = null;
    this.closing = null;
    this.counting = null;
    this.scheduler.stop();
    this.lehraVoice.stop(now);
    this.clearAccent(now);
    this.metronome.stop(now);
    this.tabla.stop(now);
    this.playing = false;
    this.syncTicker();
  }

  resetPractice(): void {
    this.practiced = 0;
    if (this.ctx && this.playing) this.playStart = this.ctx.currentTime;
  }

  update(next: EngineConfig): void {
    const prev = this.config;
    this.config = next;
    if (next.tablaOn && !prev.tablaOn) this.tablaSamples.load();
    if (next.tanpuraOn && !prev.tanpuraOn) this.tanpuraStrings?.retry();
    if (next.lehra !== prev.lehra) this.compiled = compileLehra(next.lehra);
    if (this.ctx) this.applyConfig(next, prev);
  }

  private applyConfig(next: EngineConfig, prev: EngineConfig | null): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    this.mixer.setVolumes(next.volumes);
    // Only a changed setting moves the tempo, so other controls cannot undo a ramp.
    if (!this.trainer && (!prev || prev.bpm !== next.bpm)) this.scheduler.setBpm(next.bpm);
    this.harmonium.setReeds(next.reeds);
    this.harmonium.setSound(next.harmoniumSound);
    // Silence the old instrument; the new one takes over from the next note.
    if (prev && next.instrument !== prev.instrument) this.lehraVoice.stop(now);
    const notes = this.compiled.flat().map((ev) => swaraFrequency(next.saHz, ev.semitones));
    if (next.instrument === 'harmonium') {
      this.lehraVoice = this.harmonium;
      this.harmonium.prepare(notes);
    } else {
      this.lehraVoice = this.sampled;
      this.sampled.setInstrument(next.instrument);
      this.sampled.prepare(notes);
    }

    if (prev && this.playing && (next.taal !== prev.taal || next.lehra !== prev.lehra)) {
      // Changing taal or lehra restarts from sam.
      this.lehraVoice.stop(now);
      this.clearAccent(now);
      this.metronome.stop(now);
      this.tabla.stop(now);
      this.trainer = null;
      this.closing = null;
      this.counting = null;
      this.playStart = Math.min(this.playStart, now + START_DELAY);
      this.runStart = Math.min(this.runStart, now + START_DELAY);
      this.scheduler.setBpm(next.bpm);
      this.scheduler.setMatras(next.taal.matras);
      this.scheduler.start(now + START_DELAY);
    }
    if (prev && this.playing && !next.lehraOn && prev.lehraOn) this.lehraVoice.stop(now);
    if (prev && this.playing && !next.tablaOn && prev.tablaOn) this.tabla.stop(now);

    this.applyTanpura(next, now);
    this.syncTicker();
  }

  private applyTanpura(next: EngineConfig, now: number): void {
    const choice =
      next.tanpuraSound === 'recorded' ? pickRecording(next.tanpuraFirst, next.saIndex, next.fineCents) : null;
    if (!next.tanpuraOn) this.missing.clear();
    const failed = choice !== null && this.missing.has(choice.url);
    const useRecording = choice !== null && !failed;

    const t = this.tanpura;
    const jodiHz = tanpuraSaFrequency(next.saIndex, next.fineCents);
    const retune = t.jodiHz !== jodiHz || t.first !== next.tanpuraFirst;
    t.jodiHz = jodiHz;
    t.first = next.tanpuraFirst;
    t.cycleSeconds = next.tanpuraRound;

    if (!next.tanpuraOn) {
      this.recorded.stop();
      if (t.on) t.stop(now);
      this.tanpuraSource = useRecording ? 'recorded' : failed ? 'fallback' : 'plucked';
      return;
    }
    if (useRecording) {
      this.recorded.play(choice);
      const ready = this.recorded.status === 'playing';
      this.tanpuraSource = ready ? 'recorded' : 'loading';
      // Plucked strings already sounding in this tuning carry on while it loads.
      if (t.on && (ready || retune)) t.stop(now);
      return;
    }
    this.recorded.stop();
    this.tanpuraStrings.load(jodiHz); // cheap when these recordings are loaded
    const status = this.tanpuraStrings.status;
    if (status !== 'ready') {
      this.tanpuraSource = status;
      if (t.on) t.stop(now);
      return;
    }
    this.tanpuraSource = failed ? 'fallback' : 'plucked';
    if (!t.on) t.start(now);
    else if (retune) t.retune(now);
  }

  private syncTicker(): void {
    if (this.playing || this.tanpura?.on) this.ticker.start();
    else this.ticker.stop();
  }

  private readonly onTick = (): void => {
    if (!this.ctx) return;
    this.scheduler.tick();
    this.tanpura.tick(this.ctx.currentTime);
    if (this.closing && this.ctx.currentTime >= this.closing.end) {
      this.stop();
      this.onFinish?.();
    }
  };

  private readonly onBeat = (beat: ScheduledBeat, spb: number): void => {
    const { taal, metronomeOn, tablaOn, lehraOn, saHz, stopAfter } = this.config;
    if (metronomeOn) this.metronome.click(beatInfo(taal, beat.index).kind, beat.time);
    if (isClosingSam(beat, beat.time - this.runStart, stopAfter)) {
      // Sound sam alone, hold it, and schedule nothing further.
      const hold = Math.max(spb, CLOSING_SECONDS);
      const first = this.compiled[0]?.[0];
      if (lehraOn && first) {
        accentSam(this.lehraAccent.gain, beat.time, spb);
        this.lehraVoice.noteOn(swaraFrequency(saHz, first.semitones), beat.time, hold);
      }
      // Sam's own stroke, without any that would follow it in the matra.
      if (tablaOn) this.strikeMatra(0, beat.time, 0);
      this.closing = { sam: beat.time, end: beat.time + hold + CLOSING_TAIL };
      this.scheduler.stop();
      return;
    }
    if (tablaOn) this.strikeMatra(beat.index, beat.time, spb);
    if (!lehraOn) return;
    if (beat.index === 0) accentSam(this.lehraAccent.gain, beat.time, spb);
    for (const ev of this.compiled[beat.index] ?? []) {
      const length = ev.duration * spb;
      // Lift the key briefly before striking the same swara again.
      const gap = ev.restrike ? Math.min(RESTRIKE_GAP, length * 0.3) : 0;
      this.lehraVoice.noteOn(swaraFrequency(saHz, ev.semitones), beat.time + ev.offset * spb, length - gap);
    }
  };

  /** Drop a sam accent that is scheduled or still dying away. */
  private clearAccent(now: number): void {
    this.lehraAccent.gain.cancelScheduledValues(now);
    this.lehraAccent.gain.setTargetAtTime(1, now, 0.02);
  }

  /** Play a matra's bol over `spb` seconds; with 0, only what falls on the matra itself. */
  private strikeMatra(index: number, time: number, spb: number): void {
    const { taal } = this.config;
    const weight = matraWeight(taal, index);
    const saHz = tablaSaFrequency(this.config.saIndex, this.config.fineCents);
    for (const hit of BOLS[taal.theka[index]] ?? []) {
      if (spb === 0 && hit.at > 0) continue;
      this.tabla.strike(hit.stroke, time + hit.at * spb, saHz, weight);
    }
  }

  /** Audio-clock time of what is being heard right now (allows for output latency). */
  private audibleTime(): number {
    const ctx = this.ctx!;
    return ctx.currentTime - (ctx.outputLatency || 0) - (ctx.baseLatency || 0);
  }

  getFrame(): Frame {
    if (!this.ctx) {
      return {
        beat: null,
        pluck: null,
        tanpuraSource: this.tanpuraSource,
        lehraSource: this.config.instrument === 'harmonium' ? this.config.harmoniumSound : 'recorded',
        tablaSource: this.tablaSamples.source,
        practiceSeconds: this.practiced,
        countIn: null,
        training: false,
      };
    }
    const t = this.audibleTime();
    const running = this.playing ? Math.max(0, Math.min(t, this.closing?.sam ?? t) - this.playStart) : 0;
    const beat = this.playing ? this.scheduler.beatAt(t) : null;
    const c = this.counting;
    const count = this.playing && c && !beat && t >= c.from ? Math.floor((t - c.from) / c.spb) + 1 : null;
    return {
      beat,
      pluck: this.tanpura.on ? this.tanpura.pluckAt(t) : null,
      tanpuraSource: this.tanpuraSource,
      lehraSource: this.config.instrument === 'harmonium' ? this.harmonium.source : this.sampled.source,
      tablaSource: this.tablaSamples.source,
      practiceSeconds: this.practiced + running,
      countIn: count === null ? null : Math.min(count, c!.beats),
      training: this.trainer !== null,
    };
  }

  dispose(): void {
    this.ticker.dispose();
    void this.ctx?.close();
    this.ctx = null;
  }
}
