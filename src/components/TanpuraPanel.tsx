import tanpuraPhoto from '../assets/tanpura.webp';
import type { TanpuraFirst } from '../audio/instruments/tanpura';
import type { BankStatus } from '../audio/samples/sampleBank';
import { TANPURA_ROUND_MAX, TANPURA_ROUND_MIN } from '../state/settings';
import { Panel, Segmented, Slider, Toggle } from './controls';

export const FIRST_LABEL: Record<TanpuraFirst, string> = { P: 'Pa', m: 'Ma', N: 'Ni' };

export function TanpuraPanel(props: {
  saHz: number;
  status: BankStatus;
  on: boolean;
  first: TanpuraFirst;
  /** Seconds for one round of the four strings. */
  round: number;
  onToggle: (on: boolean) => void;
  onFirst: (f: TanpuraFirst) => void;
  onRound: (seconds: number) => void;
}) {
  // Slider runs slow → fast, so invert the length of a round.
  const speed = TANPURA_ROUND_MAX + TANPURA_ROUND_MIN - props.round;
  const note = !props.on
    ? null
    : props.status === 'loading'
      ? 'Loading…'
      : props.status === 'failed'
        ? 'Could not load the tanpura. Check the connection, then switch it off and on.'
        : null;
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
        display={`${props.round.toFixed(1)} s`}
        ariaValueText={`${props.round.toFixed(1)} seconds per round`}
        onChange={(v) => props.onRound(TANPURA_ROUND_MAX + TANPURA_ROUND_MIN - v)}
      />
      {note && (
        <p className="sound-note" role="status">
          {note}
        </p>
      )}
      <p className="sound-note">Tanpura Sa {props.saHz.toFixed(2)} Hz</p>
    </Panel>
  );
}
