import { SA_OPTIONS, saFrequency } from '../music/swara';
import { Panel, Slider } from './controls';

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
      <div className="sa-grid" role="radiogroup" aria-label="Sa (tonic)">
        {SA_OPTIONS.map((o, i) => (
          <button
            key={o.name}
            type="button"
            role="radio"
            aria-checked={i === props.saIndex}
            className={`sa-key${o.name.length > 1 ? ' kali' : ''}`}
            onClick={() => props.onSa(i)}
          >
            <span className="sa-name">{o.name}</span>
            <span className="sa-label">{o.label}</span>
          </button>
        ))}
      </div>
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
