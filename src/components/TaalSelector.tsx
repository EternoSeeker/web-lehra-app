import { TAALS } from '../data/taals';
import { lehrasForTaal } from '../data/lehras';
import { LEHRA_INSTRUMENTS, type LehraInstrument } from '../audio/samples/instrumentSamples';
import type { Lehra, Taal } from '../data/types';
import { Dropdown } from './Dropdown';

/** "4+4+4+4", or "6×2" where a long run of equal vibhags would not fit. */
function grouping(vibhags: number[]): string {
  const equal = vibhags.every((v) => v === vibhags[0]);
  return equal && vibhags.length > 4 ? `${vibhags.length}×${vibhags[0]}` : vibhags.join('+');
}

export function TaalSelector(props: {
  taal: Taal;
  lehra: Lehra;
  instrument: LehraInstrument;
  onInstrument: (id: LehraInstrument) => void;
  onTaal: (id: string) => void;
  onLehra: (id: string) => void;
}) {
  return (
    <div className="taal-selector">
      <Dropdown
        label="Taal"
        value={props.taal.id}
        onChange={props.onTaal}
        options={TAALS.map((t) => ({
          value: t.id,
          label: t.name,
          meta: (
            <>
              <span className="deva" lang="hi">
                {t.nameDevanagari}
              </span>{' '}
              · {t.matras} matras · {grouping(t.vibhags)}
            </>
          ),
        }))}
      />
      <Dropdown
        label="Instrument"
        value={props.instrument}
        onChange={(id) => props.onInstrument(id as LehraInstrument)}
        options={LEHRA_INSTRUMENTS.map((i) => ({ value: i.id, label: i.name, meta: i.detail }))}
      />
      <Dropdown
        label="Lehra"
        value={props.lehra.id}
        onChange={props.onLehra}
        options={lehrasForTaal(props.taal.id).map((l) => ({
          value: l.id,
          label: l.name,
          meta: (
            <>
              Raga <strong>{l.raga}</strong>
            </>
          ),
        }))}
      />
    </div>
  );
}
