import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The full-screen practice view. It is an overlay, so it also works where the
 * browser has no Fullscreen API (iPhone Safari); where it does, the browser
 * goes full screen too, and leaving that (Esc) leaves the view.
 */
export function useFocusMode() {
  const [on, setOn] = useState(false);
  // Whether the browser, not just the overlay, is full screen because of us.
  const browser = useRef(false);

  const enter = useCallback(() => {
    setOn(true);
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      browser.current = true;
      el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
        browser.current = false; // refused: the overlay alone is fine
      });
    }
  }, []);

  const exit = useCallback(() => {
    setOn(false);
    if (browser.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    browser.current = false;
  }, []);

  const toggle = useCallback(() => (on ? exit() : enter()), [on, enter, exit]);

  useEffect(() => {
    if (!on) return;
    const onChange = () => {
      if (browser.current && !document.fullscreenElement) {
        browser.current = false;
        setOn(false);
      }
    };
    // Browsers keep Esc for themselves while full screen; this covers the overlay alone.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) exit();
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [on, exit]);

  return { on, enter, exit, toggle };
}
