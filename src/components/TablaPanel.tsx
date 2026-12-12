import tablaPhoto from '../assets/tabla.webp';
import { TABLA_PAGE } from '../audio/samples/tablaSamples';
import { Panel, Toggle } from './controls';

export function TablaPanel(props: {
  on: boolean;
  saName: string;
  saHz: number;
  /** Some recordings could not be loaded. */
  failed: boolean;
  onToggle: (on: boolean) => void;
}) {
  return (
    <Panel
      title="Tabla"
      accent="तबला"
      className={`tabla${props.on ? ' on' : ''}`}
      actions={
        <>
          <img className="tabla-photo" src={tablaPhoto} alt="" width={240} height={246} />
          <Toggle label={props.on ? 'On' : 'Off'} checked={props.on} onChange={props.onToggle} hint="B" />
        </>
      }
    >
      <div className="field">
        <span className="field-label">Tuned to Sa</span>
        <span className="tabla-sa">
          {props.saName} · {props.saHz.toFixed(2)} Hz
        </span>
      </div>
      <p className="sound-note">
        Plays the theka with the lehra. Switch the metronome off to hear the tabla alone. E is its lowest Sa and D♯ its
        highest.
      </p>
      <p className="sound-note" role="status">
        {props.failed ? (
          'Could not load the tabla recordings.'
        ) : (
          <>
            Tabla strokes by{' '}
            <a href={TABLA_PAGE} target="_blank" rel="noreferrer">
              mmiron
            </a>{' '}
            (CC0).
          </>
        )}
      </p>
    </Panel>
  );
}
