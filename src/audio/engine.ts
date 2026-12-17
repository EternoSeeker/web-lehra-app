import type { Lehra, Taal } from '../data/types';
import { accentSam } from './accent';
import { displayTime } from './displayTime';
import { keyPress, phraseVelocity, type Following } from './harmoniumPhrasing';
import { countInBeats, isClosingSam, trainerBpm, type StopAfter, type TrainerPlan } from '../music/practice';
import { BOLS, matraWeight } from '../music/bols';
import { compileLehra, currentNote, lehraBeats, upcomingNotes, type NoteEvent, type PhraseNote } from '../music/sequence';
import { swaraFrequency, tablaSaFrequency, tanpuraSaFrequency } from '../music/swara';
import { beatInfo, vibhagStarts } from '../music/taal';
import { Harmonium, type LehraSource, type ReedStops } from './instruments/harmonium';
import { Metronome } from './instruments/metronome';
import { TanpuraPlayer, TanpuraStrings, type Pluck, type TanpuraFirst } from './instruments/tanpura';
import { SampledInstrument } from './instruments/sampled';
import { Sarangi } from './instruments/sarangi';
import { Tabla, TablaSamples, type TablaSource } from './instruments/tabla';
import { Mixer, type Volumes } from './mixer';
import type { LehraInstrument } from './samples/instrumentSamples';
import type { BankStatus } from './samples/sampleBank';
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
  tanpuraFirst: TanpuraFirst;
  tanpuraRound: number;
  reeds: ReedStops;
  /** Click through one vibhag before the first sam. */
  countIn: boolean;
  stopAfter: StopAfter;
  volumes: Volumes;
}

/** What the display needs, sampled on every animation frame. */
export interface Frame {
  beat: ScheduledBeat | null;
  pluck: Pluck | null;
  /** State of the tanpura's recordings. */
  tanpuraStatus: BankStatus;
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
  private sarangi!: Sarangi;
  /** Whichever of the three plays the lehra. */
  private lehraVoice!: Harmonium | SampledInstrument | Sarangi;
  private metronome!: Metronome;
  /** Every lehra voice passes through this, which lifts it on sam. */
  private lehraAccent!: GainNode;
  private tabla!: Tabla;
  private readonly tablaSamples = new TablaSamples();
  private tanpuraStrings!: TanpuraStrings;
  private tanpura!: TanpuraPlayer;
  private scheduler!: Scheduler;
  private readonly ticker: Ticker;
  private config: EngineConfig;
  /** Note events of each form of the lehra, keyed by its notation. */
  private compiled!: Map<string[], NoteEvent[][]>;
  /** The first sam, moved forward by a practice-timer reset. */
  private playStart = 0;
  private practiced = 0;
  /** The first sam of this run, which "stop after N minutes" counts from. */
  private runStart = 0;
  private counting: { from: number; spb: number; beats: number } | null = null;
  private trainer: TrainerPlan | null = null;
  /** Set once the closing sam is scheduled. */
  private closing: { sam: number; end: number } | null = null;
  /** The harmonium's last swara, which the next key is joined to, and how many it has played. */
  private fingered: { semitones: number | null; count: number } = { semitones: null, count: 0 };
  playing = false;
  /** Called when playback ends by itself, on a closing sam. */
  onFinish: (() => void) | null = null;

  constructor(config: EngineConfig) {
    this.config = config;
    this.compile(config.lehra);
    this.ticker = new Ticker(this.onTick);
    if (config.tablaOn) this.tablaSamples.load();
  }

  private compile(lehra: Lehra): void {
    const forms = lehra.drut ? [lehra.beats, lehra.drut.beats] : [lehra.beats];
    this.compiled = new Map(forms.map((beats) => [beats, compileLehra(lehra, beats)]));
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
      this.sarangi = new Sarangi(ctx, this.harmonium);
      this.sarangi.output.connect(this.lehraAccent);
      this.lehraVoice = this.harmonium;
      this.metronome = new Metronome(ctx);
      this.metronome.output.connect(this.mixer.channels.metronome);
      this.tabla = new Tabla(ctx, this.tablaSamples);
      this.tabla.output.connect(this.mixer.channels.tabla);
      // Plucking starts once the strings have arrived.
      this.tanpuraStrings = new TanpuraStrings(ctx, () => {
        this.applyTanpura(this.config, ctx.currentTime);
        this.syncTicker();
      });
      this.tanpuraStrings.output.connect(this.mixer.channels.tanpura);
      this.tanpura = new TanpuraPlayer(this.tanpuraStrings);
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
    this.fingered = { semitones: null, count: 0 };
    this.scheduler.setBpm(bpm);
    this.scheduler.setMatras(taal.matras);
    this.harmonium.retry();
    this.sampled.retry();
    this.sarangi.retry();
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
    if (next.lehra !== prev.lehra) this.compile(next.lehra);
    if (this.ctx) this.applyConfig(next, prev);
  }

  private applyConfig(next: EngineConfig, prev: EngineConfig | null): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    this.mixer.setVolumes(next.volumes);
    // Only a changed setting moves the tempo, so other controls cannot undo a ramp.
    if (!this.trainer && (!prev || prev.bpm !== next.bpm)) this.scheduler.setBpm(next.bpm);
    this.harmonium.setReeds(next.reeds);
    // Silence the old instrument; the new one takes over from the next note.
    if (prev && next.instrument !== prev.instrument) {
      this.lehraVoice.stop(now);
      this.fingered.semitones = null;
    }
    // Both forms, so that crossing into drut finds its notes loaded.
    const notes = [...this.compiled.values()].flat(2).map((ev) => swaraFrequency(next.saHz, ev.semitones));
    if (next.instrument === 'harmonium') {
      this.lehraVoice = this.harmonium;
      this.harmonium.prepare(notes);
    } else if (next.instrument === 'sarangi') {
      this.lehraVoice = this.sarangi;
      this.sarangi.prepare(
        [...this.compiled.values()].map((melody) => melody.flat().map((ev) => ev.semitones)),
        next.saHz,
      );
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
      this.fingered = { semitones: null, count: 0 };
      this.playStart = Math.min(this.playStart, now + START_DELAY);
      this.runStart = Math.min(this.runStart, now + START_DELAY);
      this.scheduler.setBpm(next.bpm);
      this.scheduler.setMatras(next.taal.matras);
      this.scheduler.start(now + START_DELAY);
    }
    if (prev && this.playing && !next.lehraOn && prev.lehraOn) {
      this.lehraVoice.stop(now);
      this.fingered.semitones = null;
    }
    if (prev && this.playing && !next.tablaOn && prev.tablaOn) this.tabla.stop(now);

    this.applyTanpura(next, now);
    this.syncTicker();
  }

  private applyTanpura(next: EngineConfig, now: number): void {
    const t = this.tanpura;
    const jodiHz = tanpuraSaFrequency(next.saIndex, next.fineCents);
    const retune = t.jodiHz !== jodiHz || t.first !== next.tanpuraFirst;
    t.jodiHz = jodiHz;
    t.first = next.tanpuraFirst;
    t.cycleSeconds = next.tanpuraRound;

    if (next.tanpuraOn) this.tanpuraStrings.load(jodiHz); // cheap when already loaded
    if (!next.tanpuraOn || this.tanpuraStrings.status !== 'ready') {
      if (t.on) t.stop(now);
    } else if (!t.on) t.start(now);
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
    // Chosen by the tempo at sam, so the melody never changes form mid-cycle.
    const melody = this.compiled.get(lehraBeats(this.config.lehra, beat.samBpm))!;
    if (isClosingSam(beat, beat.time - this.runStart, stopAfter)) {
      // Sound sam alone, hold it, and schedule nothing further.
      const hold = Math.max(spb, CLOSING_SECONDS);
      const first = melody[0]?.[0];
      if (lehraOn && first) {
        accentSam(this.lehraAccent.gain, beat.time, spb);
        if (this.lehraVoice instanceof Sarangi) {
          this.bowCurrent(melody, melody, beat, spb);
          this.lehraVoice.release(beat.time + hold);
        } else if (this.lehraVoice instanceof Harmonium) {
          this.lehraVoice.pump(beat.cycle * taal.matras, beat.time, hold);
          this.finger(melody, first, beat.time, hold, 'none');
        } else this.lehraVoice.noteOn(swaraFrequency(saHz, first.semitones), beat.time, hold);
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
    if (this.lehraVoice instanceof Sarangi) {
      const following = beat.index === taal.matras - 1 ? this.nextMelody(beat.cycle + 1) : melody;
      this.bowCurrent(melody, following, beat, spb);
      for (const note of upcomingNotes(melody, following, beat.index)) this.bow(note, beat.time, spb);
      return;
    }
    if (this.lehraVoice instanceof Harmonium) {
      this.lehraVoice.pump(beat.cycle * taal.matras + beat.index, beat.time, spb);
      for (const ev of melody[beat.index] ?? []) {
        this.finger(melody, ev, beat.time + ev.offset * spb, ev.duration * spb, ev.restrike ? 'same' : 'other');
      }
      return;
    }
    for (const ev of melody[beat.index] ?? []) {
      const length = ev.duration * spb;
      // Lift the key briefly before striking the same swara again.
      const gap = ev.restrike ? Math.min(RESTRIKE_GAP, length * 0.3) : 0;
      this.lehraVoice.noteOn(swaraFrequency(saHz, ev.semitones), beat.time + ev.offset * spb, length - gap);
    }
  };

  /** One note of the lehra on the harmonium, joined to the one before and phrased. */
  private finger(melody: NoteEvent[][], ev: NoteEvent, time: number, length: number, following: Following): void {
    const { taal, saHz } = this.config;
    const pitches = melody.flat().map((n) => n.semitones).sort((a, b) => a - b);
    const velocity = phraseVelocity({
      beat: ev.beat,
      offset: ev.offset,
      matras: taal.matras,
      vibhagStarts: vibhagStarts(taal),
      semitones: ev.semitones,
      median: pitches[pitches.length >> 1],
      count: this.fingered.count++,
    });
    const key = keyPress(length, this.fingered.semitones, ev.semitones, following, velocity);
    this.fingered.semitones = ev.semitones;
    this.harmonium.press(swaraFrequency(saHz, ev.semitones), time, key);
  }

  /**
   * The sarangi starts sliding to a note before its beat, so each matra's first note
   * is given to it one matra early. This catches what that misses: the very first
   * note, the lehra switched on midway, or a change of form that came too late.
   */
  private bowCurrent(melody: NoteEvent[][], following: NoteEvent[][], beat: ScheduledBeat, spb: number): void {
    const note = currentNote(melody, following, beat.index);
    if (note && this.sarangi.target !== note.semitones) this.bow(note, beat.time, spb);
  }

  private bow(note: PhraseNote, time: number, spb: number): void {
    this.sarangi.play(
      {
        semitones: note.semitones,
        time: time + note.at * spb,
        length: note.length * spb,
        previousLength: note.previousLength * spb,
        next: { semitones: note.next.semitones, length: note.next.length * spb },
      },
      this.config.saHz,
    );
  }

  /** The melody of avartan `cycle`, as far as the tempo is known now. */
  private nextMelody(cycle: number): NoteEvent[][] {
    const bpm = (this.trainer && trainerBpm(this.trainer, cycle)) ?? this.config.bpm;
    return this.compiled.get(lehraBeats(this.config.lehra, bpm))!;
  }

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

  getFrame(): Frame {
    if (!this.ctx) {
      return {
        beat: null,
        pluck: null,
        tanpuraStatus: 'ready',
        lehraSource: 'recorded',
        tablaSource: this.tablaSamples.source,
        practiceSeconds: this.practiced,
        countIn: null,
        training: false,
      };
    }
    const t = displayTime(this.ctx, performance.now());
    const running = this.playing ? Math.max(0, Math.min(t, this.closing?.sam ?? t) - this.playStart) : 0;
    const beat = this.playing ? this.scheduler.beatAt(t) : null;
    const c = this.counting;
    const count = this.playing && c && !beat && t >= c.from ? Math.floor((t - c.from) / c.spb) + 1 : null;
    return {
      beat,
      pluck: this.tanpura.on ? this.tanpura.pluckAt(t) : null,
      tanpuraStatus: this.tanpuraStrings.status,
      lehraSource: this.lehraVoice.source,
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
