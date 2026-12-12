import type { CSSProperties } from 'react';
import type { Lehra, Taal } from '../data/types';
import { splitRows, vibhagStarts } from '../music/taal';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { Sargam } from './Sargam';
import { Toggle } from './controls';

/** The whole avartan: vibhags in balanced rows, each matra with its bol and, if wanted, the lehra's swaras. */
export function CycleGrid({
  taal,
  lehra,
  beatIndex,
  showNotes,
  onShowNotes,
}: {
  taal: Taal;
  lehra: Lehra;
  beatIndex: number | null;
  showNotes: boolean;
  onShowNotes: (on: boolean) => void;
}) {
  // On a phone, eight matras in a row do not fit: a divided matra needs ~50px.
  const phone = useMediaQuery('(max-width: 520px)');
  const narrow = useMediaQuery('(max-width: 560px)');
  const starts = vibhagStarts(taal);
  // Long bols such as TiRaKiTa need wider cells, so fewer to a row.
  const longBols = taal.theka.some((bol) => bol.length > 5);
  const rows = splitRows(taal.vibhags, phone ? 5 : narrow || longBols ? 8 : 12);
  return (
    <div className="cycle">
      <div className="cycle-head">
        <Toggle label="Lehra notes" checked={showNotes} onChange={onShowNotes} />
      </div>
      <div
        className="cycle-grid"
        role="table"
        aria-label={showNotes ? `${taal.name} theka and ${lehra.name}` : `${taal.name} theka`}
      >
        {rows.map((row, r) => (
          <div key={r} className="cycle-row">
            {row.map((v) => {
              const start = starts[v];
              const len = taal.vibhags[v];
              const mark = taal.marks[v];
              const kind = mark === 'X' ? 'sam' : mark === '0' ? 'khali' : 'tali';
              return (
                <div key={v} className={`vibhag ${kind}`} role="rowgroup" style={{ '--len': len } as CSSProperties}>
                  <div className="vibhag-mark" title={kind === 'sam' ? 'Sam' : kind === 'khali' ? 'Khali' : 'Tali'}>
                    {mark}
                  </div>
                  <div className="vibhag-cells" role="row">
                    {Array.from({ length: len }, (_, k) => {
                      const i = start + k;
                      return (
                        <div key={i} role="cell" className={`cell${beatIndex === i ? ' active' : ''}`}>
                          <span className="cell-num">{i + 1}</span>
                          <span className="cell-bol">{taal.theka[i]}</span>
                          {showNotes && <Sargam beat={lehra.beats[i] ?? '-'} />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
