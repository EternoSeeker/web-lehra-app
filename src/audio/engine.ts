import type { Lehra, Taal } from '../data/types';
import { compileLehra, type NoteEvent } from '../music/sequence';
import { swaraFrequency, tanpuraSaFrequency } from '../music/swara';
import { beatInfo } from '../music/taal';
import { Harmonium, type HarmoniumSound, type HarmoniumSource, type ReedStops } from './instruments/harmonium';
import { Metronome } from './instruments/metronome';
import { TanpuraPlayer, TanpuraStrings, type Pluck, type TanpuraFirst } from './instruments/tanpura';
import { RecordedTanpura } from './instruments/tanpuraRecorded';
import type { Instrument } from './instruments/types';
import { Mixer, type Volumes } from './mixer';
import { pickRecording } from './samples/tanpuraRecordings';
import { Scheduler, type ScheduledBeat } from './scheduler';
import { Ticker } from './ticker';

export interface EngineConfig {
  taal: Taal;
  lehra: Lehra;
  bpm: number;
  saHz: number;
  saIndex: number;
  fineCents: number;
  lehraOn: boolean;
  metronomeOn: boolean;
  tanpuraOn: boolean;
  tanpuraSound: TanpuraSound;
  tanpuraFirst: TanpuraFirst;
  tanpuraCycle: number;
  reeds: ReedStops;
  harmoniumSound: HarmoniumSound;
  volumes: Volumes;
}

export type TanpuraSound = 'synth' | 'recorded';

/** What is actually sounding; `fallback` means the synth replaced a missing recording. */
export type TanpuraSource = 'synth' | 'loading' | 'recorded' | 'fallback';

/** What the display needs, sampled on every animation frame. */
export interface Frame {
  beat: ScheduledBeat | null;
  pluck: Pluck | null;
  tanpuraSource: TanpuraSource;
  harmoniumSource: HarmoniumSource;
  /** Seconds played in this session (accumulates across Play/Stop). */
  practiceSeconds: number;
}

const START_DELAY = 0.08;
/** Seconds of silence between two strikes of the same swara. */
const RESTRIKE_GAP = 0.07;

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
  /** Plays the lehra. A sample-based instrument could replace the harmonium here. */
  private lehraVoice!: Instrument;
  private metronome!: Metronome;
  private tanpuraStrings!: TanpuraStrings;
  private tanpura!: TanpuraPlayer;
  private recorded!: RecordedTanpura;
  /** Recordings that failed to load since the tanpura was switched on. */
  private readonly missing = new Set<string>();
  private tanpuraSource: TanpuraSource = 'synth';
  private scheduler!: Scheduler;
  private readonly ticker: Ticker;
  private config: EngineConfig;
  private compiled: NoteEvent[][];
  private playStart = 0;
  private practiced = 0;
  playing = false;

  constructor(config: EngineConfig) {
    this.config = config;
    this.compiled = compileLehra(config.lehra);
    this.ticker = new Ticker(this.onTick);
  }

  /** Create or resume the AudioContext. Call from a click or key handler. */
  unlock(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.mixer = new Mixer(ctx);
      this.harmonium = new Harmonium(ctx);
      this.lehraVoice = this.harmonium;
      this.lehraVoice.output.connect(this.mixer.channels.lehra);
      this.metronome = new Metronome(ctx);
      this.metronome.output.connect(this.mixer.channels.metronome);
      this.tanpuraStrings = new TanpuraStrings(ctx);
      this.tanpuraStrings.output.connect(this.mixer.channels.tanpura);
      this.tanpura = new TanpuraPlayer(this.tanpuraStrings);
      this.recorded = new RecordedTanpura(ctx, (choice) => {
        this.missing.add(choice.url);
        this.applyConfig(this.config, this.config);
      });
      this.recorded.output.connect(this.mixer.channels.tanpura);
      this.scheduler = new Scheduler({
        getTime: () => ctx.currentTime,
        onBeat: this.onBeat,
        bpm: this.config.bpm,
        matras: this.config.taal.matras,
      });
      this.applyConfig(this.config, null);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  play(): void {
    const ctx = this.unlock();
    this.scheduler.setMatras(this.config.taal.matras);
    this.harmonium.retry();
    this.playStart = ctx.currentTime + START_DELAY;
    this.scheduler.start(this.playStart);
    this.playing = true;
    this.syncTicker();
  }

  stop(): void {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime;
    this.practiced += Math.max(0, now - this.playStart);
    this.scheduler.stop();
    this.lehraVoice.stop(now);
    this.metronome.stop(now);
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
    if (next.lehra !== prev.lehra) this.compiled = compileLehra(next.lehra);
    if (this.ctx) this.applyConfig(next, prev);
  }

  private applyConfig(next: EngineConfig, prev: EngineConfig | null): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    this.mixer.setVolumes(next.volumes);
    this.scheduler.setBpm(next.bpm);
    this.harmonium.setReeds(next.reeds);
    this.harmonium.setSound(next.harmoniumSound);
    this.harmonium.prepare(this.compiled.flat().map((ev) => swaraFrequency(next.saHz, ev.semitones)));

    if (prev && this.playing && (next.taal !== prev.taal || next.lehra !== prev.lehra)) {
      // Changing taal or lehra restarts from sam.
      this.lehraVoice.stop(now);
      this.metronome.stop(now);
      this.scheduler.setMatras(next.taal.matras);
      this.scheduler.start(now + START_DELAY);
    }
    if (prev && this.playing && !next.lehraOn && prev.lehraOn) this.lehraVoice.stop(now);

    this.applyTanpura(next, now);
    this.syncTicker();
  }

  private applyTanpura(next: EngineConfig, now: number): void {
    const choice =
      next.tanpuraSound === 'recorded' ? pickRecording(next.tanpuraFirst, next.saIndex, next.fineCents) : null;
    if (!next.tanpuraOn) this.missing.clear();
    const failed = choice !== null && this.missing.has(choice.url);
    const useRecording = choice !== null && !failed;
    this.tanpuraSource = useRecording ? 'recorded' : failed ? 'fallback' : 'synth';

    const t = this.tanpura;
    const jodiHz = tanpuraSaFrequency(next.saIndex, next.fineCents);
    const retune = t.jodiHz !== jodiHz || t.first !== next.tanpuraFirst;
    t.jodiHz = jodiHz;
    t.first = next.tanpuraFirst;
    t.cycleSeconds = next.tanpuraCycle;

    if (next.tanpuraOn && useRecording) {
      if (t.on) t.stop(now);
      this.recorded.play(choice);
      return;
    }
    this.recorded.stop();
    if (!next.tanpuraOn) {
      if (t.on) t.stop(now);
      return;
    }
    this.tanpuraStrings.load(jodiHz); // cheap when these strings are cached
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
  };

  private readonly onBeat = (beat: ScheduledBeat, spb: number): void => {
    const { taal, metronomeOn, lehraOn, saHz } = this.config;
    if (metronomeOn) this.metronome.click(beatInfo(taal, beat.index).kind, beat.time);
    if (!lehraOn) return;
    for (const ev of this.compiled[beat.index] ?? []) {
      const length = ev.duration * spb;
      // Lift the key briefly before striking the same swara again.
      const gap = ev.restrike ? Math.min(RESTRIKE_GAP, length * 0.3) : 0;
      this.lehraVoice.noteOn(swaraFrequency(saHz, ev.semitones), beat.time + ev.offset * spb, length - gap);
    }
  };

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
        harmoniumSource: this.config.harmoniumSound,
        practiceSeconds: this.practiced,
      };
    }
    const t = this.audibleTime();
    const running = this.playing ? Math.max(0, t - this.playStart) : 0;
    return {
      beat: this.playing ? this.scheduler.beatAt(t) : null,
      pluck: this.tanpura.on ? this.tanpura.pluckAt(t) : null,
      tanpuraSource:
        this.tanpuraSource === 'recorded' && this.recorded.status === 'loading' ? 'loading' : this.tanpuraSource,
      harmoniumSource: this.harmonium.source,
      practiceSeconds: this.practiced + running,
    };
  }

  dispose(): void {
    this.ticker.dispose();
    void this.ctx?.close();
    this.ctx = null;
  }
}
