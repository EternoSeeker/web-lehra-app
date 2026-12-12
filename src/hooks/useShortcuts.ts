import { useEffect, useRef } from 'react';

export interface ShortcutHandlers {
  togglePlay: () => void;
  nudgeBpm: (delta: number) => void;
  tap: () => void;
  toggleTanpura: () => void;
  toggleTabla: () => void;
  toggleMetronome: () => void;
  toggleLehra: () => void;
  toggleFullscreen: () => void;
}

export const SHORTCUTS: [key: string, action: string][] = [
  ['Space', 'Play / stop'],
  ['↑ ↓', 'Tempo ±1'],
  ['← →', 'Tempo ±5'],
  ['T', 'Tap tempo'],
  ['D', 'Tanpura (drone)'],
  ['B', 'Tabla (bols)'],
  ['M', 'Metronome'],
  ['L', 'Lehra'],
  ['F', 'Full screen'],
];

function isTextField(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.closest('[role="listbox"]')) return true; // an open dropdown
  if (el.isContentEditable || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return el.type !== 'checkbox' && el.type !== 'radio' && el.type !== 'button';
  return false;
}

/**
 * Global keyboard shortcuts. Ignored while typing in a field, adjusting a
 * slider or choosing from an open list (where the keys already have a meaning).
 * Otherwise Space means play/stop, even when a button has focus, so it never
 * "clicks" the last button pressed.
 */
export function useShortcuts(handlers: ShortcutHandlers): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTextField(e.target)) return;
      const h = ref.current;
      switch (e.key) {
        case ' ':
          if (!e.repeat) h.togglePlay();
          break;
        case 'ArrowUp':
          h.nudgeBpm(1);
          break;
        case 'ArrowDown':
          h.nudgeBpm(-1);
          break;
        case 'ArrowRight':
          h.nudgeBpm(5);
          break;
        case 'ArrowLeft':
          h.nudgeBpm(-5);
          break;
        case 't':
        case 'T':
          if (!e.repeat) h.tap();
          break;
        case 'd':
        case 'D':
          if (!e.repeat) h.toggleTanpura();
          break;
        case 'b':
        case 'B':
          if (!e.repeat) h.toggleTabla();
          break;
        case 'm':
        case 'M':
          if (!e.repeat) h.toggleMetronome();
          break;
        case 'l':
        case 'L':
          if (!e.repeat) h.toggleLehra();
          break;
        case 'f':
        case 'F':
          if (!e.repeat) h.toggleFullscreen();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    // Stop a focused button from also being activated by the space key.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' && !isTextField(e.target)) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);
}
