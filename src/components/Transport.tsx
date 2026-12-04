function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function Transport(props: {
  playing: boolean;
  onToggle: () => void;
  practiceSeconds: number;
  onResetPractice: () => void;
}) {
  return (
    <div className="transport">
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
      <div className="practice">
        <span className="practice-label">Practice</span>
        <span className="practice-time" aria-label="Practice time">
          {formatTime(props.practiceSeconds)}
        </span>
        <button type="button" className="link-button" onClick={props.onResetPractice}>
          Reset
        </button>
      </div>
    </div>
  );
}
