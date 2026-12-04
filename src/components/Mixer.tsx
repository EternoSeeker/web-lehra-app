import type { Volumes } from '../audio/mixer';
import { Panel, Slider, Toggle } from './controls';

const ROWS: { key: keyof Volumes; label: string }[] = [
  { key: 'lehra', label: 'Lehra' },
  { key: 'tanpura', label: 'Tanpura' },
  { key: 'metronome', label: 'Metronome' },
  { key: 'master', label: 'Master' },
];

export function Mixer(props: {
  volumes: Volumes;
  onVolume: (channel: keyof Volumes, value: number) => void;
  lehraOn: boolean;
  onLehra: (on: boolean) => void;
}) {
  return (
    <Panel
      title="Mixer"
      className="mixer"
      actions={<Toggle label="Lehra" checked={props.lehraOn} onChange={props.onLehra} hint="L" />}
    >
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
