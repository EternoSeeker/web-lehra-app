export const MIN_BPM = 30;
export const MAX_BPM = 300;

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return MIN_BPM;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

/**
 * Tap tempo: averages the last few intervals. A pause longer than
 * `resetAfterMs` starts a new measurement.
 */
export class TapTempo {
  private taps: number[] = [];

  constructor(
    private readonly maxTaps = 6,
    private readonly resetAfterMs = 2000,
  ) {}

  /** Record a tap at `timeMs`; returns the tempo once there are two taps. */
  tap(timeMs: number): number | null {
    const prev = this.taps[this.taps.length - 1];
    if (prev !== undefined && timeMs - prev > this.resetAfterMs) this.taps = [];
    this.taps.push(timeMs);
    if (this.taps.length > this.maxTaps) this.taps.shift();
    if (this.taps.length < 2) return null;
    const span = this.taps[this.taps.length - 1] - this.taps[0];
    const avg = span / (this.taps.length - 1);
    if (avg <= 0) return null;
    return clampBpm(60000 / avg);
  }

  reset(): void {
    this.taps = [];
  }
}
