import { useEffect, useState } from 'react';
import type { LehraEngine, TanpuraSource } from '../audio/engine';
import type { HarmoniumSource } from '../audio/instruments/harmonium';

export interface FrameView {
  /** Matra being heard (0-based), or null when stopped / before the first beat. */
  beatIndex: number | null;
  cycle: number;
  practiceSeconds: number;
  pluckString: number | null;
  /** Changes with every pluck, so the display can restart its animation. */
  pluckId: number;
  tanpuraSource: TanpuraSource;
  harmoniumSource: HarmoniumSource;
}

const EMPTY: FrameView = {
  beatIndex: null,
  cycle: 0,
  practiceSeconds: 0,
  pluckString: null,
  pluckId: 0,
  tanpuraSource: 'synth',
  harmoniumSource: 'synth',
};

function same(a: FrameView, b: FrameView): boolean {
  return (
    a.beatIndex === b.beatIndex &&
    a.cycle === b.cycle &&
    a.practiceSeconds === b.practiceSeconds &&
    a.pluckString === b.pluckString &&
    a.pluckId === b.pluckId &&
    a.tanpuraSource === b.tanpuraSource &&
    a.harmoniumSource === b.harmoniumSource
  );
}

/**
 * Samples the engine on every animation frame and re-renders only when the
 * beat, cycle, whole second, tanpura pluck or sound source changes. Change `refresh` to
 * re-read once while inactive (e.g. after resetting the practice timer).
 */
export function useFrame(engine: LehraEngine, active: boolean, refresh = 0): FrameView {
  const [view, setView] = useState<FrameView>(EMPTY);

  useEffect(() => {
    const read = (): FrameView => {
      const f = engine.getFrame();
      return {
        beatIndex: f.beat?.index ?? null,
        cycle: f.beat?.cycle ?? 0,
        practiceSeconds: Math.floor(f.practiceSeconds),
        pluckString: f.pluck?.string ?? null,
        pluckId: f.pluck ? Math.round(f.pluck.time * 1000) : 0,
        tanpuraSource: f.tanpuraSource,
        harmoniumSource: f.harmoniumSource,
      };
    };
    const update = () => {
      const next = read();
      setView((prev) => (same(prev, next) ? prev : next));
    };
    update();
    if (!active) return;
    let raf = 0;
    const loop = () => {
      update();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      update();
    };
  }, [engine, active, refresh]);

  return view;
}
