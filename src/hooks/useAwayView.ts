import { useCallback, useEffect, useState } from 'react';
import { useIdle } from './useIdle';

/** How long without a touch counts as being away. */
const AWAY_AFTER_MS = 20_000;

/** Turns on once the screen is left alone while `enabled`, and stays on until `back`. */
export function useAwayView(enabled: boolean) {
  const [on, setOn] = useState(false);
  const idle = useIdle(enabled && !on, AWAY_AFTER_MS);

  useEffect(() => {
    if (idle) setOn(true);
  }, [idle]);

  // Playback ending by itself (stop on sam) brings the app back.
  useEffect(() => {
    if (!enabled) setOn(false);
  }, [enabled]);

  const back = useCallback(() => setOn(false), []);

  return { on, back };
}
