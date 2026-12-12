import { REEDS, type HarmoniumSound, type LehraSource, type Reed, type ReedStops } from '../audio/instruments/harmonium';
import type { Volumes } from '../audio/mixer';
import type { LehraInstrument } from '../audio/samples/instrumentSamples';
import { Panel, Segmented, Slider, Toggle } from './controls';

const ROWS: { key: keyof Volumes; label: string }[] = [
  { key: 'lehra', label: 'Lehra' },
  { key: 'tanpura', label: 'Tanpura' },
  { key: 'tabla', label: 'Tabla' },
  { key: 'metronome', label: 'Metronome' },
  { key: 'master', label: 'Master' },
];

const REED_LABEL: Record<Reed, { label: string; title: string }> = {
  bass: { label: 'Bass', title: 'Bass reed: an octave below' },
  male: { label: 'Male', title: 'Male reed: at pitch' },
  female: { label: 'Female', title: 'Female reed: an octave above' },
};

/** Harmonium stops: any combination, but at least one reed stays drawn. */
function ReedStopsPicker(props: { reeds: ReedStops; onChange: (reeds: ReedStops) => void }) {
  const count = REEDS.filter((r) => props.reeds[r]).length;
  return (
    <div className="field">
      <span className="field-label">Harmonium reeds</span>
      <div className="segmented" role="group" aria-label="Harmonium reeds">
        {REEDS.map((r) => {
          const on = props.reeds[r];
          return (
            <button
              key={r}
              type="button"
              aria-pressed={on}
              title={REED_LABEL[r].title}
              disabled={on && count === 1}
              onClick={() => props.onChange({ ...props.reeds, [r]: !on })}
            >
              {REED_LABEL[r].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** What to say while recordings are on their way or missing, or null once they are in. */
function sampleNote(instrument: LehraInstrument, source: LehraSource): string | null {
  if (source === 'fallback') return `Could not load the ${instrument} recordings, so some notes use the synth.`;
  return source === 'loading' ? 'Loading…' : null;
}

export function Mixer(props: {
  volumes: Volumes;
  onVolume: (channel: keyof Volumes, value: number) => void;
  lehraOn: boolean;
  onLehra: (on: boolean) => void;
  instrument: LehraInstrument;
  reeds: ReedStops;
  onReeds: (reeds: ReedStops) => void;
  sound: HarmoniumSound;
  source: LehraSource;
  onSound: (sound: HarmoniumSound) => void;
}) {
  const usesRecordings = props.instrument !== 'harmonium' || props.sound === 'recorded';
  const note = usesRecordings ? sampleNote(props.instrument, props.source) : null;
  return (
    <Panel
      title="Mixer"
      className="mixer"
      actions={<Toggle label="Lehra" checked={props.lehraOn} onChange={props.onLehra} hint="L" />}
    >
      {props.instrument === 'harmonium' && (
        <>
          <ReedStopsPicker reeds={props.reeds} onChange={props.onReeds} />
          <div className="field">
            <span className="field-label">Harmonium sound</span>
            <Segmented
              label="Harmonium sound"
              value={props.sound}
              onChange={props.onSound}
              options={[
                { value: 'synth', label: 'Synth' },
                { value: 'recorded', label: 'Recorded' },
              ]}
            />
          </div>
        </>
      )}
      {note && (
        <p className="sound-note" role="status">
          {note}
        </p>
      )}
      {ROWS.map((r) => (
        <Slider
          key={r.key}
          label={r.label}
          min={0}
          max={100}
          value={Math.round(props.volumes[r.key] * 100)}
          display={`${Math.round(props.volumes[r.key] * 100)}`}
          ariaValueText={`${Math.round(props.volumes[r.key] * 100)} percent`}
          onChange={(v) => props.onVolume(r.key, v / 100)}
        />
      ))}
    </Panel>
  );
}
