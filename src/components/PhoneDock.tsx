export type PhoneTab = 'taal' | 'laya' | 'sound' | 'riyaz';

const TABS: { id: PhoneTab; label: string; icon: string }[] = [
  // The chakra, a metronome, a speaker and a rising tempo.
  { id: 'taal', label: 'Taal', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4' },
  { id: 'laya', label: 'Laya & Sa', icon: 'M7 21h10L14.5 3h-5zM12 15l6-9' },
  { id: 'sound', label: 'Sound', icon: 'M4 9.5h3.5L12 5v14l-4.5-4.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' },
  { id: 'riyaz', label: 'Riyaz', icon: 'M4 20h16M5 16l5-5 3 3 6-7M14.5 7H19v4.5' },
];

/** The phone's bottom bar: play and tempo within thumb's reach, and the sections of the app. */
export function PhoneDock(props: {
  tab: PhoneTab;
  onTab: (tab: PhoneTab) => void;
  playing: boolean;
  onToggle: () => void;
  bpm: number;
  onNudge: (delta: number) => void;
}) {
  return (
    <div className="dock">
      <div className="dock-player">
        <div className="dock-tempo" role="group" aria-label="Tempo">
          <button type="button" onClick={() => props.onNudge(-1)} aria-label="Slower by 1">
            −
          </button>
          <button
            type="button"
            className="dock-bpm"
            onClick={() => props.onTab('laya')}
            aria-label={`${props.bpm} BPM: open tempo`}
          >
            <strong>{props.bpm}</strong>
            <span>BPM</span>
          </button>
          <button type="button" onClick={() => props.onNudge(1)} aria-label="Faster by 1">
            +
          </button>
        </div>
        <button
          type="button"
          className={`play-button${props.playing ? ' playing' : ''}`}
          onClick={props.onToggle}
          aria-label={props.playing ? 'Stop' : 'Play'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {props.playing ? <rect x="6" y="6" width="12" height="12" rx="1.5" /> : <path d="M8 5.5v13l10.5-6.5z" />}
          </svg>
          <span>{props.playing ? 'Stop' : 'Play'}</span>
        </button>
      </div>
      <nav className="dock-tabs" aria-label="Sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={props.tab === t.id ? 'page' : undefined}
            onClick={() => props.onTab(t.id)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
