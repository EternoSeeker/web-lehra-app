import { formatDuration } from '../music/practice';

export function Transport(props: {
  playing: boolean;
  onToggle: () => void;
  /** False where the play button lives elsewhere (the phone's bottom bar). */
  showPlay: boolean;
  practiceSeconds: number;
  onResetPractice: () => void;
  /** Absent where the app already fills the screen (installed on a phone). */
  onFullscreen?: () => void;
}) {
  return (
    <div className="transport">
      {props.showPlay && (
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
      )}
      <div className="practice">
        <span className="practice-label">Practice</span>
        <span className="practice-time" aria-label="Practice time">
          {formatDuration(props.practiceSeconds)}
        </span>
        <button type="button" className="link-button" onClick={props.onResetPractice}>
          Reset
        </button>
      </div>
      {props.onFullscreen && (
        <button
          type="button"
          className="icon-button"
          onClick={props.onFullscreen}
          aria-label="Full screen"
          title="Full screen (F)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
      )}
    </div>
  );
}
