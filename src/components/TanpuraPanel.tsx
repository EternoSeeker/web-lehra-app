import type { TanpuraSound, TanpuraSource } from '../audio/engine';
import type { TanpuraFirst } from '../audio/instruments/tanpura';
import { RECORDINGS_PAGE, type RecordingChoice } from '../audio/samples/tanpuraRecordings';
import { TANPURA_CYCLE_MAX, TANPURA_CYCLE_MIN } from '../state/settings';
import { Panel, Segmented, Slider, Toggle } from './controls';

const FIRST_LABEL: Record<TanpuraFirst, string> = { P: 'Pa', m: 'Ma', N: 'Ni' };

/** Four strings drawn vertically; the one just plucked shimmers. */
function Strings({ first, plucked, pluckId }: { first: TanpuraFirst; plucked: number | null; pluckId: number }) {
  const labels = [FIRST_LABEL[first], 'Sa', 'Sa', 'Sa'];
  const sub = ['mandra', '', '', 'kharaj'];
  return (
    <div className="tanpura-strings" aria-hidden="true">
      <svg viewBox="0 0 200 150" preserveAspectRatio="none">
        <path className="tanpura-bridge" d="M 20 130 Q 100 120 180 130" />
        <path className="tanpura-bridge" d="M 30 14 L 170 14" />
        {labels.map((_, i) => {
          const x = 46 + i * 36;
          const active = plucked === i;
          return (
            <line
              key={active ? `${i}-${pluckId}` : i}
              x1={x}
              x2={x}
              y1={14}
              y2={128}
              className={`string${active ? ' plucked' : ''}${i === 3 ? ' thick' : ''}`}
            />
          );
        })}
      </svg>
      <div className="string-labels">
        {labels.map((l, i) => (
          <span key={i} className={plucked === i ? 'active' : ''}>
            {l}
            {sub[i] && <small>{sub[i]}</small>}
          </span>
        ))}
      </div>
    </div>
  );
}

/** What is sounding when "Recorded" is chosen, with credit for the recording. */
function RecordingNote({ on, source, recording }: { on: boolean; source: TanpuraSource; recording: RecordingChoice | null }) {
  if (!recording) return <>No Ni recording, so this plays the synth.</>;
  if (on && source === 'fallback') {
    return (
      <>
        {import.meta.env.DEV
          ? 'Recording not found, so this plays the synth. Run npm run tanpura:fetch.'
          : 'Could not load the recording, so this plays the synth.'}
      </>
    );
  }
  const shifted = recording.shift ? `, raised ${recording.shift} semitone${recording.shift > 1 ? 's' : ''}` : '';
  return (
    <>
      {on && source === 'loading' && 'Loading… '}
      Tanpura audio from{' '}
      <a href={RECORDINGS_PAGE} target="_blank" rel="noreferrer">
        Raga Junglism
      </a>{' '}
      (George Howlett): {recording.key} recording, looped{shifted}.
    </>
  );
}

export function TanpuraPanel(props: {
  saHz: number;
  sound: TanpuraSound;
  source: TanpuraSource;
  recording: RecordingChoice | null;
  onSound: (sound: TanpuraSound) => void;
  on: boolean;
  first: TanpuraFirst;
  cycle: number;
  plucked: number | null;
  pluckId: number;
  onToggle: (on: boolean) => void;
  onFirst: (f: TanpuraFirst) => void;
  onCycle: (seconds: number) => void;
}) {
  // Slider runs slow → fast, so invert the cycle length.
  const speed = TANPURA_CYCLE_MAX + TANPURA_CYCLE_MIN - props.cycle;
  const recorded = props.sound === 'recorded';
  // A recording has its own pluck speed; the slider only drives the synth.
  const fixedSpeed = recorded && props.recording !== null && !(props.on && props.source === 'fallback');
  return (
    <Panel
      title="Tanpura"
      accent="तानपूरा"
      className={`tanpura${props.on ? ' on' : ''}`}
      actions={<Toggle label={props.on ? 'On' : 'Off'} checked={props.on} onChange={props.onToggle} hint="D" />}
    >
      <Strings first={props.first} plucked={props.on ? props.plucked : null} pluckId={props.pluckId} />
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
        min={TANPURA_CYCLE_MIN}
        max={TANPURA_CYCLE_MAX}
        step={0.5}
        value={speed}
        disabled={fixedSpeed}
        display={fixedSpeed ? '–' : `${props.cycle.toFixed(1)} s`}
        ariaValueText={fixedSpeed ? 'Set by the recording' : `${props.cycle.toFixed(1)} seconds per round`}
        onChange={(v) => props.onCycle(TANPURA_CYCLE_MAX + TANPURA_CYCLE_MIN - v)}
      />
      <div className="field sound">
        <span className="field-label">Sound</span>
        <Segmented
          label="Tanpura sound"
          value={props.sound}
          onChange={props.onSound}
          options={[
            { value: 'synth', label: 'Synth' },
            { value: 'recorded', label: 'Recorded' },
          ]}
        />
      </div>
      {recorded && (
        <p className="tanpura-note" role="status">
          <RecordingNote on={props.on} source={props.source} recording={props.recording} />
        </p>
      )}
      <p className="tanpura-note">Tanpura Sa {props.saHz.toFixed(2)} Hz</p>
    </Panel>
  );
}
