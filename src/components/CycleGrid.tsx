import type { CSSProperties } from 'react';
import type { Taal } from '../data/types';
import { splitRows, vibhagStarts } from '../music/taal';
import { useMediaQuery } from '../hooks/useMediaQuery';

/** The whole avartan: vibhags in balanced rows, each matra with its bol. */
export function CycleGrid({ taal, beatIndex }: { taal: Taal; beatIndex: number | null }) {
  // On a phone, eight matras in a row are too tight.
  const phone = useMediaQuery('(max-width: 520px)');
  const narrow = useMediaQuery('(max-width: 560px)');
  const starts = vibhagStarts(taal);
  // Long bols such as TiRaKiTa need wider cells, so fewer to a row.
  const longBols = taal.theka.some((bol) => bol.length > 5);
  const rows = splitRows(taal.vibhags, phone ? 5 : narrow || longBols ? 8 : 12);
  return (
    <div className="cycle">
      <div className="cycle-grid" role="table" aria-label={`${taal.name} theka`}>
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
