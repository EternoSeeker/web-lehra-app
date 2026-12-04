/**
 * A pitched instrument. Synthesized voices implement this now; a sample-based
 * voice (recorded harmonium, sarangi or tanpura) can implement the same
 * interface later and be swapped in without touching the engine.
 */
export interface Instrument {
  /** Connect this to a mixer channel. */
  readonly output: AudioNode;
  /** Prepare for a new Sa (pre-render buffers, fetch samples, …). */
  load(saHz: number): void | Promise<void>;
  /** Play a note at `time` (audio-clock seconds) for `duration` seconds. */
  noteOn(freq: number, time: number, duration: number, velocity?: number): void;
  /** Silence everything still sounding or scheduled, fading from `time`. */
  stop(time: number, fadeSeconds?: number): void;
}

/** A sounding voice that can be faded out and stopped early. */
export interface Voice {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
}

/** Keeps track of live voices so they can be silenced on stop. */
export class VoiceSet {
  private voices = new Set<Voice>();

  add(voice: Voice): void {
    this.voices.add(voice);
    const last = voice.sources[voice.sources.length - 1];
    last.addEventListener('ended', () => this.voices.delete(voice));
  }

  stopAll(time: number, fadeSeconds: number): void {
    for (const v of this.voices) {
      v.gain.gain.cancelScheduledValues(time);
      v.gain.gain.setTargetAtTime(0, time, fadeSeconds / 4);
      for (const s of v.sources) {
        try {
          s.stop(time + fadeSeconds);
        } catch {
          /* already stopped */
        }
      }
    }
    this.voices.clear();
  }
}
