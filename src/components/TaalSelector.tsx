import { TAALS } from '../data/taals';
import { lehrasForTaal } from '../data/lehras';
import type { Lehra, Taal } from '../data/types';
import { Dropdown } from './Dropdown';

export function TaalSelector(props: {
  taal: Taal;
  lehra: Lehra;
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
              · {t.matras} matras · {t.vibhags.join('+')}
            </>
          ),
        }))}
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
