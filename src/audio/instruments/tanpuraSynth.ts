/**
 * Renders one plucked tanpura string as raw samples (no Web Audio needed, so
 * it can be unit tested). Additive synthesis: each harmonic decays on its own,
 * and a band of boosted harmonics sweeps downward after the pluck, imitating
 * the buzzing shimmer that the jawari (curved bridge) gives a real tanpura.
 */
export function renderTanpuraString(
  sampleRate: number,
  freq: number,
  seconds = 7,
  seed = 1,
): Float32Array {
  const n = Math.floor(sampleRate * seconds);
  const out = new Float32Array(n);
  const rand = mulberry32(seed);
  const maxHarmonic = Math.max(1, Math.min(48, Math.floor(9000 / freq)));
  const block = 128;

  for (let k = 1; k <= maxHarmonic; k++) {
    const w = (2 * Math.PI * k * freq) / sampleRate;
    const c2 = 2 * Math.cos(w);
    const phase = rand() * 2 * Math.PI;
    let s1 = Math.sin(phase - w); // y[-1]
    let s0 = Math.sin(phase); // y[0]
    const base = 1 / k ** 0.85;
    const tau = 3.4 / (1 + 0.035 * k);

    const amp = (t: number) => {
      // Jawari band: centre falls from high to low harmonics over ~2 s.
      const centre = 5 + 22 * Math.exp(-t / 1.4);
      const d = k - centre;
      const band = k <= 2 ? 1 : 0.3 + 2.2 * Math.exp(-(d * d) / (2 * 2.8 * 2.8));
      return base * Math.exp(-t / tau) * band;
    };

    for (let start = 0; start < n; start += block) {
      const end = Math.min(n, start + block);
      const a0 = amp(start / sampleRate);
      const a1 = amp(end / sampleRate);
      const da = (a1 - a0) / (end - start);
      let a = a0;
      for (let i = start; i < end; i++) {
        out[i] += a * s0;
        const next = c2 * s0 - s1;
        s1 = s0;
        s0 = next;
        a += da;
      }
    }
  }

  // Pluck transient: a short burst of softened noise.
  const burst = Math.floor(sampleRate * 0.025);
  let lp = 0;
  for (let i = 0; i < burst && i < n; i++) {
    lp += 0.25 * ((rand() * 2 - 1) - lp);
    out[i] += 0.6 * lp * Math.exp(-i / (burst / 4));
  }

  // Short fade-in, fade-out at the end, normalise.
  const fadeIn = Math.floor(sampleRate * 0.004);
  const fadeOut = Math.floor(sampleRate * 0.4);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    if (i < fadeIn) out[i] *= i / fadeIn;
    if (i > n - fadeOut) out[i] *= (n - i) / fadeOut;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0) for (let i = 0; i < n; i++) out[i] *= 0.8 / peak;
  return out;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
