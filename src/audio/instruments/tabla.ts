import type { Stroke } from '../../music/bols';
import { SampleBank } from '../samples/sampleBank';
import { onsetSeconds, TABLA_FILES, TABLA_STROKES, tablaPath, tablaRate, type TablaStroke } from '../samples/tablaSamples';
import { VoiceSet } from './types';

/** How long the hand takes to silence a ringing drum before striking it again. */
const DAMP_SECONDS = 0.025;

export type TablaSource = 'loading' | 'recorded' | 'failed';

interface Recording {
  buffer: AudioBuffer;
  offset: number;
}

interface Ringing {
  time: number;
  level: number;
  gain: GainNode;
  source: AudioBufferSourceNode;
}

/**
 * The stroke recordings. They are decoded outside the playing context, so they
 * can load before the first tap, when the browser does not yet allow sound.
 */
export class TablaSamples {
  private decoder: OfflineAudioContext | null = null;
  private readonly bank = new SampleBank<Recording>((path) => this.fetchSample(path));

  load(): void {
    this.bank.want(TABLA_FILES);
  }

  retry(): void {
    this.bank.retry();
  }

  get(stroke: Stroke): Recording | undefined {
    return this.bank.get(tablaPath(stroke));
  }

  get source(): TablaSource {
    const status = this.bank.status;
    return status === 'ready' ? 'recorded' : status;
  }

  private async fetchSample(path: string): Promise<Recording> {
    const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    this.decoder ??= new OfflineAudioContext(1, 1, 48000);
    const buffer = await this.decoder.decodeAudioData(await res.arrayBuffer());
    return { buffer, offset: onsetSeconds(buffer.getChannelData(0), buffer.sampleRate) };
  }
}

/** Plays recorded strokes. A stroke that has not loaded is left out. */
export class Tabla {
  readonly output: GainNode;
  private readonly voices = new VoiceSet();
  private readonly ringing: Partial<Record<TablaStroke['drum'], Ringing>> = {};

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly samples: TablaSamples,
  ) {
    this.output = ctx.createGain();
  }

  /** Strokes must be given in the order they sound. `weight` scales how hard it is struck. */
  strike(stroke: Stroke, time: number, saHz: number, weight = 1): void {
    const recording = this.samples.get(stroke);
    if (!recording) return;
    const { drum, gain: level } = TABLA_STROKES[stroke];

    // The next stroke on a drum stops the one still ringing on it.
    const before = this.ringing[drum];
    if (before && before.time < time) {
      before.gain.gain.setValueAtTime(before.level, time);
      before.gain.gain.linearRampToValueAtTime(0, time + DAMP_SECONDS);
      before.source.stop(time + DAMP_SECONDS);
    }

    // No two strikes of a drum sound quite alike.
    const vary = level * weight * 10 ** ((Math.random() * 1.6 - 0.8) / 20);
    const gain = this.ctx.createGain();
    gain.gain.value = vary;
    gain.connect(this.output);
    const source = this.ctx.createBufferSource();
    source.buffer = recording.buffer;
    source.playbackRate.value = tablaRate(stroke, saHz) * 2 ** ((Math.random() * 8 - 4) / 1200);
    source.connect(gain);
    source.start(time, recording.offset);
    this.voices.add({ gain, sources: [source] });
    this.ringing[drum] = { time, level: vary, gain, source };
  }

  stop(time: number): void {
    delete this.ringing.dayan;
    delete this.ringing.bayan;
    this.voices.stopAll(time, 0.05);
  }
}
