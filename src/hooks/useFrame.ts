import { useEffect, useState } from 'react';
import type { LehraEngine } from '../audio/engine';
import type { LehraSource } from '../audio/instruments/harmonium';
import type { TablaSource } from '../audio/instruments/tabla';
import type { BankStatus } from '../audio/samples/sampleBank';

export interface FrameView {
  /** Matra being heard (0-based), or null when stopped / before the first beat. */
  beatIndex: number | null;
  cycle: number;
  practiceSeconds: number;
  tanpuraStatus: BankStatus;
  lehraSource: LehraSource;
  tablaSource: TablaSource;
  /** Tempo of the beat being heard. */
  bpm: number | null;
  /** Tempo at the sam of the avartan being heard. */
  samBpm: number | null;
  countIn: number | null;
  training: boolean;
}

const EMPTY: FrameView = {
  beatIndex: null,
  cycle: 0,
  practiceSeconds: 0,
  tanpuraStatus: 'ready',
  lehraSource: 'recorded',
  tablaSource: 'recorded',
  bpm: null,
  samBpm: null,
  countIn: null,
  training: false,
};

function same(a: FrameView, b: FrameView): boolean {
  return (
    a.beatIndex === b.beatIndex &&
    a.cycle === b.cycle &&
    a.practiceSeconds === b.practiceSeconds &&
    a.tanpuraStatus === b.tanpuraStatus &&
    a.lehraSource === b.lehraSource &&
    a.tablaSource === b.tablaSource &&
    a.bpm === b.bpm &&
    a.samBpm === b.samBpm &&
    a.countIn === b.countIn &&
    a.training === b.training
  );
}

/**
 * Samples the engine on every animation frame and re-renders only when the
 * beat, cycle, tempo, whole second or sound source changes. Change `refresh` to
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
        tanpuraStatus: f.tanpuraStatus,
        lehraSource: f.lehraSource,
        tablaSource: f.tablaSource,
        bpm: f.beat?.bpm ?? null,
        samBpm: f.beat?.samBpm ?? null,
        countIn: f.countIn,
        training: f.training,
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
