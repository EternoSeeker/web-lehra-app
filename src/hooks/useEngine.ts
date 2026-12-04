import { useCallback, useEffect, useRef, useState } from 'react';
import { LehraEngine, type EngineConfig } from '../audio/engine';

/** One engine for the app's lifetime, kept in sync with the current config. */
export function useEngine(config: EngineConfig) {
  const ref = useRef<LehraEngine | null>(null);
  if (!ref.current) ref.current = new LehraEngine(config);
  const engine = ref.current;
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    engine.update(config);
  }, [engine, config]);

  const play = useCallback(() => {
    engine.play();
    setPlaying(true);
  }, [engine]);

  const stop = useCallback(() => {
    engine.stop();
    setPlaying(false);
  }, [engine]);

  const toggle = useCallback(() => {
    if (engine.playing) stop();
    else play();
  }, [engine, play, stop]);

  /** Create/resume audio inside a user gesture (needed before the tanpura can sound). */
  const unlock = useCallback(() => {
    engine.unlock();
  }, [engine]);

  return { engine, playing, play, stop, toggle, unlock };
}
