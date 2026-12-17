export type Channel = 'lehra' | 'tanpura' | 'tabla' | 'metronome';
export type Volumes = Record<Channel | 'master', number>;

/** Slider position (0–1) to gain, roughly matching how loudness is heard. */
export function volumeToGain(v: number): number {
  const c = Math.min(1, Math.max(0, v));
  return c * c;
}

/**
 * Evens out the sources, so that equal sliders give a balanced mix. As recorded,
 * the tanpura is far louder than the lehra; trimmed, the drone sits under it.
 */
export const CHANNEL_TRIM: Record<Channel, number> = {
  lehra: 1.41, // +3 dB
  tanpura: 0.32, // -10 dB
  tabla: 1,
  metronome: 1,
};

/** The limiter looks this far ahead (seconds), so all sound leaves that much late. */
export const LIMITER_DELAY = 0.006;

/** Channel gains → master gain → limiter → speakers. */
export class Mixer {
  readonly channels: Record<Channel, GainNode>;
  private readonly master: GainNode;

  constructor(private readonly ctx: AudioContext) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    limiter.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.connect(limiter);
    const channel = () => {
      const g = ctx.createGain();
      g.connect(this.master);
      return g;
    };
    this.channels = { lehra: channel(), tanpura: channel(), tabla: channel(), metronome: channel() };
  }

  setVolumes(v: Volumes): void {
    const t = this.ctx.currentTime;
    const set = (node: GainNode, value: number, trim = 1) =>
      node.gain.setTargetAtTime(volumeToGain(value) * trim, t, 0.02);
    set(this.master, v.master);
    for (const name of Object.keys(this.channels) as Channel[]) {
      set(this.channels[name], v[name], CHANNEL_TRIM[name]);
    }
  }
}
