import { SA_OPTIONS, saFrequency } from '../music/swara';
import { Panel, Slider } from './controls';
import { Dropdown } from './Dropdown';

export function PitchControl(props: {
  saIndex: number;
  fineCents: number;
  onSa: (i: number) => void;
  onFine: (cents: number) => void;
}) {
  const hz = saFrequency(props.saIndex, props.fineCents);
  return (
    <Panel
      title="Sa"
      accent="षड्ज"
      className="pitch"
      actions={<span className="panel-note">{hz.toFixed(1)} Hz</span>}
    >
      <Dropdown
        compact
        label="Key"
        value={String(props.saIndex)}
        onChange={(v) => props.onSa(Number(v))}
        options={SA_OPTIONS.map((o, i) => ({ value: String(i), label: o.name, meta: o.label }))}
      />
      <Slider
        label="Fine tune"
        min={-50}
        max={50}
        value={props.fineCents}
        display={`${props.fineCents > 0 ? '+' : ''}${props.fineCents}¢`}
        ariaValueText={`${props.fineCents} cents`}
        onChange={props.onFine}
      />
    </Panel>
  );
}
