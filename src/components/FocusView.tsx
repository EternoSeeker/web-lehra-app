import { useEffect, useRef } from 'react';
import type { Lehra, Taal } from '../data/types';
import type { FrameView } from '../hooks/useFrame';
import { useIdle } from '../hooks/useIdle';
import { LEHRA_INSTRUMENTS } from '../audio/samples/instrumentSamples';
import { formatDuration, stopAfterLabel } from '../music/practice';
import { layaName } from '../music/taal';
import { SA_OPTIONS } from '../music/swara';
import type { Settings } from '../state/settings';
import { BeatChakra } from './BeatChakra';
import { CycleGrid } from './CycleGrid';
import { FIRST_LABEL } from './TanpuraPanel';
import { Toggle } from './controls';

function Stat(props: { label: string; value: string; note?: string; wide?: boolean }) {
  return (
    <div className={`focus-stat${props.wide ? ' wide' : ''}`}>
      <span className="focus-stat-label">{props.label}</span>
      <span className="focus-stat-value">{props.value}</span>
      {props.note && <span className="focus-stat-note">{props.note}</span>}
    </div>
  );
}

/**
 * The practice view: the chakra, tempo, avartan count and the rest of what a
 * riyaz needs at arm's length. While playing, the controls fade out after a
 * few seconds and return on any movement, touch or key.
 *
 * `passive` is the view an installed phone app shows when left alone: the
 * display only, and a tap anywhere goes back.
 */
export function FocusView(props: {
  passive: boolean;
  taal: Taal;
  lehra: Lehra;
  settings: Settings;
  frame: FrameView;
  playing: boolean;
  onToggle: () => void;
  onNudge: (delta: number) => void;
  onTap: () => void;
  onTanpura: (on: boolean) => void;
  onTabla: (on: boolean) => void;
  onMetronome: (on: boolean) => void;
  onLehra: (on: boolean) => void;
  onExit: () => void;
}) {
  const { taal, lehra, settings: s, frame } = props;
  const idle = useIdle(props.playing);

  // Take focus on entering and give it back on leaving.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    root.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  const instrument = LEHRA_INSTRUMENTS.find((i) => i.id === s.instrument)?.name ?? s.instrument;
  const sa = SA_OPTIONS[s.saIndex];
  const cents = s.fineCents === 0 ? '' : ` ${s.fineCents > 0 ? '+' : '−'}${Math.abs(s.fineCents)}¢`;
  const limit = stopAfterLabel(s.stopAfter);
  const avartansOf = s.stopAfter.on && s.stopAfter.unit === 'cycles' ? ` of ${s.stopAfter.amount}` : '';
  const started = frame.beatIndex !== null;

  return (
    <div
      ref={root}
      tabIndex={-1}
      className={`focus${idle ? ' idle' : ''}${props.passive ? ' passive' : ''}`}
      // On click, not on touch: a touch would fall through to the button underneath.
      onClick={props.passive ? props.onExit : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={props.passive ? 'Practice view' : 'Full screen practice view'}
    >
      {!props.passive && (
        <div className="focus-bar focus-top">
          <span className="focus-brand">
            Lehra Baithak <span className="deva" lang="hi">लहरा बैठक</span>
          </span>
          <button type="button" className="focus-exit" onClick={props.onExit} title="Exit full screen (Esc)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
            </svg>
            Exit
          </button>
        </div>
      )}

      <header className="focus-title">
        <h2>
          {taal.name} <span className="deva" lang="hi">{taal.nameDevanagari}</span>
        </h2>
        <p>
          {lehra.name} · Raga {lehra.raga} · {instrument}
        </p>
      </header>

      <div className="focus-main">
        <BeatChakra taal={taal} beatIndex={frame.beatIndex} cycle={frame.cycle} countIn={frame.countIn} />

        <div className="focus-side">
          <div className="focus-stats">
            <Stat label="Laya" value={`${s.bpm}`} note={`BPM · ${layaName(s.bpm)}`} />
            <Stat label="Avartan" value={started ? `${frame.cycle + 1}${avartansOf}` : '—'} />
            <Stat label="Practice" value={formatDuration(frame.practiceSeconds)} />
            <Stat label="Sa" value={sa.name} note={`${sa.label}${cents}`} />
            <Stat
              label="Tanpura"
              value={s.tanpuraOn ? FIRST_LABEL[s.tanpuraFirst] : 'Off'}
              note={s.tanpuraOn ? 'first string' : undefined}
            />
          </div>

          {(limit || frame.training || s.countIn) && (
            <ul className="focus-tags" aria-label="Riyaz settings in use">
              {frame.training && <li>Laya trainer → {s.trainer.target} BPM</li>}
              {limit && <li>{limit}</li>}
              {s.countIn && <li>Count-in</li>}
            </ul>
          )}

          <CycleGrid taal={taal} beatIndex={frame.beatIndex} />
        </div>
      </div>

      {!props.passive && (
        <div className="focus-bar focus-bottom">
          <div className="focus-tempo" role="group" aria-label="Tempo">
            <button type="button" onClick={() => props.onNudge(-5)} aria-label="Slower by 5">−5</button>
            <button type="button" onClick={() => props.onNudge(-1)} aria-label="Slower by 1">−1</button>
            <button type="button" className="tap-button" onClick={props.onTap} title="Tap along with the beat (T)">
              Tap
            </button>
            <button type="button" onClick={() => props.onNudge(1)} aria-label="Faster by 1">+1</button>
            <button type="button" onClick={() => props.onNudge(5)} aria-label="Faster by 5">+5</button>
          </div>
          <button
            type="button"
            className={`play-button${props.playing ? ' playing' : ''}`}
            onClick={props.onToggle}
            aria-label={props.playing ? 'Stop' : 'Play'}
            title="Space"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {props.playing ? <rect x="6" y="6" width="12" height="12" rx="1.5" /> : <path d="M8 5.5v13l10.5-6.5z" />}
            </svg>
            <span>{props.playing ? 'Stop' : 'Play'}</span>
          </button>
          <div className="focus-toggles">
            <Toggle label="Tanpura" checked={s.tanpuraOn} onChange={props.onTanpura} hint="D" />
            <Toggle label="Tabla" checked={s.tablaOn} onChange={props.onTabla} hint="B" />
            <Toggle label="Metronome" checked={s.metronomeOn} onChange={props.onMetronome} hint="M" />
            <Toggle label="Lehra" checked={s.lehraOn} onChange={props.onLehra} hint="L" />
          </div>
        </div>
      )}

      {props.passive && (
        <button type="button" className="focus-return">
          Tap anywhere to return
        </button>
      )}
    </div>
  );
}
