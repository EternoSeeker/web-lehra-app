import { useId } from 'react';
import { TAALS } from '../data/taals';
import { lehrasForTaal } from '../data/lehras';
import type { Lehra, Taal } from '../data/types';

export function TaalSelector(props: {
  taal: Taal;
  lehra: Lehra;
  onTaal: (id: string) => void;
  onLehra: (id: string) => void;
}) {
  const lehraId = useId();
  const lehras = lehrasForTaal(props.taal.id);
  return (
    <div className="taal-selector">
      <div className="taal-tabs" role="radiogroup" aria-label="Taal">
        {TAALS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={t.id === props.taal.id}
            className="taal-tab"
            onClick={() => props.onTaal(t.id)}
          >
            <span className="taal-name">{t.name}</span>
            <span className="taal-meta">
              <span className="deva" lang="hi">
                {t.nameDevanagari}
              </span>{' '}
              · {t.matras} matras · {t.vibhags.join('+')}
            </span>
          </button>
        ))}
      </div>
      <div className="lehra-pick">
        <label htmlFor={lehraId}>Lehra</label>
        <select id={lehraId} value={props.lehra.id} onChange={(e) => props.onLehra(e.target.value)}>
          {lehras.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <span className="raga">
          Raga <strong>{props.lehra.raga}</strong>
        </span>
      </div>
    </div>
  );
}
