import { Panel, Toggle } from './controls';

const LEGEND = [
  { kind: 'sam', mark: 'X', name: 'Sam', sound: 'bell' },
  { kind: 'tali', mark: '2 3', name: 'Tali', sound: 'click' },
  { kind: 'khali', mark: '0', name: 'Khali', sound: 'low tok' },
  { kind: 'beat', mark: '·', name: 'Other matras', sound: 'soft tick' },
];

export function MetronomePanel(props: { on: boolean; onToggle: (on: boolean) => void }) {
  return (
    <Panel
      title="Metronome"
      className="metronome"
      actions={<Toggle label={props.on ? 'On' : 'Off'} checked={props.on} onChange={props.onToggle} hint="M" />}
    >
      <ul className="legend">
        {LEGEND.map((l) => (
          <li key={l.kind} className={l.kind}>
            <span className="legend-mark">{l.mark}</span>
            <span>{l.name}</span>
            <span className="legend-sound">{l.sound}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
