import type { InstallKind } from '../install';

const SHARE_ICON = (
  <svg className="share-icon" viewBox="0 0 24 24" role="img" aria-label="Share">
    <path d="M12 15V3.5M8 7l4-4 4 4M7 11H5.5v9.5h13V11H17" />
  </svg>
);

/** A card above the play bar, offering to put the app on the home screen. */
export function InstallPrompt(props: {
  kind: Exclude<InstallKind, null>;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  return (
    <aside className="install-card" aria-labelledby="install-title">
      <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width={48} height={48} />
      <div>
        <h2 id="install-title">Install Lehra Baithak</h2>
        <p>
          {props.kind === 'ios' ? (
            <>
              Tap {SHARE_ICON} Share, then <strong>Add to Home Screen</strong>.
            </>
          ) : props.kind === 'ios-in-app' ? (
            <>
              Open this page in Safari, then tap Share and <strong>Add to Home Screen</strong>.
            </>
          ) : props.kind === 'menu' ? (
            <>
              Open the browser menu, then <strong>Add to Home screen</strong>.
            </>
          ) : (
            'Full screen from your home screen, and it works offline.'
          )}
        </p>
      </div>
      <div className="install-actions">
        <button type="button" className="link-button" onClick={props.onDismiss}>
          Not now
        </button>
        {props.kind === 'prompt' && (
          <button type="button" className="install-button" onClick={props.onInstall}>
            Install
          </button>
        )}
      </div>
    </aside>
  );
}
