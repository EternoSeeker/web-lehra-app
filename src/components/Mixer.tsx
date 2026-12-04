import { REEDS, type Reed, type ReedStops } from '../audio/instruments/harmonium';
import type { Volumes } from '../audio/mixer';
import { Panel, Slider, Toggle } from './controls';

const ROWS: { key: keyof Volumes; label: string }[] = [
  { key: 'lehra', label: 'Lehra' },
  { key: 'tanpura', label: 'Tanpura' },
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

export function Mixer(props: {
  volumes: Volumes;
  onVolume: (channel: keyof Volumes, value: number) => void;
  lehraOn: boolean;
  onLehra: (on: boolean) => void;
  reeds: ReedStops;
  onReeds: (reeds: ReedStops) => void;
}) {
  return (
    <Panel
      title="Mixer"
      className="mixer"
      actions={<Toggle label="Lehra" checked={props.lehraOn} onChange={props.onLehra} hint="L" />}
    >
      <ReedStopsPicker reeds={props.reeds} onChange={props.onReeds} />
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
