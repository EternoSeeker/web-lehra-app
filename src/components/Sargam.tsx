import { parseBeat, swaraDisplay } from '../music/swara';

/**
 * One matra of lehra notation in the Bhatkhande style: komal swaras
 * underlined, tivra Ma with a stroke above, a dot above for the upper
 * octave and below for the lower octave, and a dash for a held note.
 */
export function Sargam({ beat }: { beat: string }) {
  let tokens;
  try {
    tokens = parseBeat(beat);
  } catch {
    return <span className="sargam">?</span>;
  }
  return (
    <span className={`sargam${tokens.length > 1 ? ' divided' : ''}`}>
      {tokens.map((tok, i) => {
        const d = swaraDisplay(tok);
        if (!d) {
          return (
            <span key={i} className="swara hold" aria-label="hold">
              –
            </span>
          );
        }
        const cls = ['swara', d.komal && 'komal', d.tivra && 'tivra', d.octave > 0 && 'tar', d.octave < 0 && 'mandra']
          .filter(Boolean)
          .join(' ');
        const name = `${d.komal ? 'komal ' : d.tivra ? 'tivra ' : ''}${d.letter}${d.octave > 0 ? ' upper' : d.octave < 0 ? ' lower' : ''}`;
        return (
          <span key={i} className={cls} aria-label={name}>
            {d.letter}
          </span>
        );
      })}
    </span>
  );
}
