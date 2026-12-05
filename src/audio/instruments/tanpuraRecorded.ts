import { DEFAULT_LOOP, makeSeamlessLoop } from '../samples/seamlessLoop';
import type { RecordingChoice } from '../samples/tanpuraRecordings';

export type RecordedStatus = 'off' | 'loading' | 'playing' | 'failed';

/**
 * The source files are 25 minutes at 320 kbps (40 kB per second), far too big
 * to decode whole. Only the opening is fetched and a loop is cut from it,
 * skipping the fade-in.
 */
const SKIP_SECONDS = 30;
const FETCH_BYTES = 6_000_000;
/** The files are quiet; this brings them level with the synthesized strings. */
const GAIN = 3;
const FADE_IN = 0.4;

interface Voice {
  url: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Plays a looped tanpura recording. Pitch changes alter its speed too. */
export class RecordedTanpura {
  readonly output: GainNode;
  status: RecordedStatus = 'off';
  private readonly cache = new Map<string, Promise<AudioBuffer>>();
  private wanted: RecordingChoice | null = null;
  private voice: Voice | null = null;

  constructor(
    private readonly ctx: AudioContext,
    private readonly onFail: (choice: RecordingChoice) => void,
  ) {
    this.output = ctx.createGain();
  }

  /** Start, switch or retune. Safe to call again with the same choice. */
  play(choice: RecordingChoice): void {
    const previous = this.wanted;
    this.wanted = choice;
    if (this.voice?.url === choice.url) {
      this.voice.source.playbackRate.setTargetAtTime(choice.rate, this.ctx.currentTime, 0.03);
      this.status = 'playing';
      return;
    }
    if (previous?.url === choice.url && this.status === 'loading') return;
    this.fadeOut(0.3);
    this.status = 'loading';
    void this.load(choice.url).then(
      (buffer) => {
        if (this.wanted?.url !== choice.url || this.voice?.url === choice.url) return;
        this.begin(buffer, this.wanted);
      },
      (error: unknown) => {
        this.cache.delete(choice.url);
        if (this.wanted?.url !== choice.url) return;
        console.warn(`Tanpura recording ${choice.file} unavailable:`, error);
        this.wanted = null;
        this.status = 'failed';
        this.onFail(choice);
      },
    );
  }

  stop(fadeSeconds = 1.2): void {
    this.wanted = null;
    this.status = 'off';
    this.fadeOut(fadeSeconds);
  }

  private begin(buffer: AudioBuffer, choice: RecordingChoice): void {
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = choice.rate;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(GAIN, now + FADE_IN);
    source.connect(gain).connect(this.output);
    source.start(now);
    this.voice = { url: choice.url, source, gain };
    this.status = 'playing';
  }

  private fadeOut(seconds: number): void {
    const v = this.voice;
    if (!v) return;
    this.voice = null;
    const now = this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setValueAtTime(v.gain.gain.value, now);
    v.gain.gain.linearRampToValueAtTime(0, now + seconds);
    v.source.stop(now + seconds + 0.05);
    v.source.onended = () => v.gain.disconnect();
  }

  /** Decoded loops are large (about 30 MB each), so only the last two are kept. */
  private load(url: string): Promise<AudioBuffer> {
    let entry = this.cache.get(url);
    if (entry) this.cache.delete(url);
    else entry = this.fetchLoop(url);
    this.cache.set(url, entry);
    if (this.cache.size > 2) this.cache.delete(this.cache.keys().next().value!);
    return entry;
  }

  private async fetchLoop(url: string): Promise<AudioBuffer> {
    // No HTTP cache on the dev server: after a "missing file" reply, Chrome would
    // mix that cached page into a later ranged read of the real file.
    const res = await fetch(url, {
      cache: import.meta.env.DEV ? 'no-store' : 'default',
      headers: { Range: `bytes=0-${FETCH_BYTES - 1}` },
    });
    // The dev server answers a missing file with the app's HTML page.
    if (!res.ok || res.headers.get('content-type')?.includes('text/html')) {
      throw new Error(`could not read ${url} (HTTP ${res.status})`);
    }
    const bytes = (await res.arrayBuffer()).slice(0, FETCH_BYTES);
    const decoded = await this.ctx.decodeAudioData(bytes);
    const rate = decoded.sampleRate;
    const from = SKIP_SECONDS * rate;
    const region = Array.from({ length: decoded.numberOfChannels }, (_, c) =>
      decoded.getChannelData(c).subarray(from, from + Math.ceil((DEFAULT_LOOP.maxSeconds + 10) * rate)),
    );
    const loop = makeSeamlessLoop(region, rate);
    const buffer = this.ctx.createBuffer(loop.length, loop[0].length, rate);
    loop.forEach((data, c) => buffer.copyToChannel(data, c));
    return buffer;
  }
}
