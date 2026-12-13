import type { TanpuraSound, TanpuraSource } from '../audio/engine';
import tanpuraPhoto from '../assets/tanpura.webp';
import type { TanpuraFirst } from '../audio/instruments/tanpura';
import type { RecordingChoice } from '../audio/samples/tanpuraRecordings';
import { TANPURA_ROUND_MAX, TANPURA_ROUND_MIN } from '../state/settings';
import { Panel, Segmented, Slider, Toggle } from './controls';

export const FIRST_LABEL: Record<TanpuraFirst, string> = { P: 'Pa', m: 'Ma', N: 'Ni' };

/** What to say when something other than the chosen sound is heard, or null. */
function soundNote(
  on: boolean,
  sound: TanpuraSound,
  source: TanpuraSource,
  recording: RecordingChoice | null,
): string | null {
  if (on && source === 'loading') return 'Loading…';
  if (on && source === 'failed') {
    return 'Could not load the tanpura. Check the connection, then switch it off and on.';
  }
  if (sound !== 'recorded') return null;
  if (!recording) return 'No Ni recording, so this plays the plucked strings.';
  if (on && source === 'fallback') {
    return import.meta.env.DEV
      ? 'Recording not found, so this plays the plucked strings. Run npm run tanpura:fetch.'
      : 'Could not load the recording, so this plays the plucked strings.';
  }
  return null;
}

export function TanpuraPanel(props: {
  saHz: number;
  sound: TanpuraSound;
  source: TanpuraSource;
  recording: RecordingChoice | null;
  onSound: (sound: TanpuraSound) => void;
  on: boolean;
  first: TanpuraFirst;
  /** Seconds for one round of the plucked strings. */
  round: number;
  onToggle: (on: boolean) => void;
  onFirst: (f: TanpuraFirst) => void;
  onRound: (seconds: number) => void;
}) {
  // Slider runs slow → fast, so invert the length of a round.
  const speed = TANPURA_ROUND_MAX + TANPURA_ROUND_MIN - props.round;
  // A recording has its own pluck speed; the slider only drives the plucked strings.
  const fixedSpeed =
    props.sound === 'recorded' && props.recording !== null && !(props.on && props.source === 'fallback');
  const note = soundNote(props.on, props.sound, props.source, props.recording);
  return (
    <Panel
      title="Tanpura"
      accent="तानपूरा"
      className={`tanpura${props.on ? ' on' : ''}`}
      actions={
        <>
          <img className="tanpura-photo" src={tanpuraPhoto} alt="" width={960} height={248} />
          <Toggle label={props.on ? 'On' : 'Off'} checked={props.on} onChange={props.onToggle} hint="D" />
        </>
      }
    >
      <div className="field">
        <span className="field-label">First string</span>
        <Segmented
          label="First string"
          value={props.first}
          onChange={props.onFirst}
          options={(['P', 'm', 'N'] as TanpuraFirst[]).map((f) => ({
            value: f,
            label: FIRST_LABEL[f],
            title: `Tune the first string to mandra ${FIRST_LABEL[f]}`,
          }))}
        />
      </div>
      <Slider
        label="Speed"
        min={TANPURA_ROUND_MIN}
        max={TANPURA_ROUND_MAX}
        step={0.5}
        value={speed}
        disabled={fixedSpeed}
        display={fixedSpeed ? '–' : `${props.round.toFixed(1)} s`}
        ariaValueText={fixedSpeed ? 'Set by the recording' : `${props.round.toFixed(1)} seconds per round`}
        onChange={(v) => props.onRound(TANPURA_ROUND_MAX + TANPURA_ROUND_MIN - v)}
      />
      <div className="field sound">
        <span className="field-label">Sound</span>
        <Segmented
          label="Tanpura sound"
          value={props.sound}
          onChange={props.onSound}
          options={[
            { value: 'plucked', label: 'Plucked' },
            { value: 'recorded', label: 'Recorded' },
          ]}
        />
      </div>
      {note && (
        <p className="sound-note" role="status">
          {note}
        </p>
      )}
      <p className="sound-note">Tanpura Sa {props.saHz.toFixed(2)} Hz</p>
    </Panel>
  );
}
