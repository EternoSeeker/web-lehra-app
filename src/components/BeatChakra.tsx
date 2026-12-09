import type { Taal } from '../data/types';
import { beatInfo, vibhagStarts } from '../music/taal';

const SIZE = 320;
const C = SIZE / 2;
const R = 122;
const LABEL_R = 148;

function point(i: number, n: number, r: number): [number, number] {
  const a = (i / n) * 2 * Math.PI - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function arc(from: number, to: number, n: number, r: number): string {
  const [x1, y1] = point(from, n, r);
  const [x2, y2] = point(to, n, r);
  const large = (to - from) / n > 0.5 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

const KIND_LABEL = { sam: 'Sam', tali: 'Tali', khali: 'Khali', beat: '' } as const;
const KIND_DEVA = { sam: 'सम', tali: 'ताली', khali: 'ख़ाली', beat: '' } as const;

/**
 * The taal as a circle (chakra): one bead per matra, clockwise from sam at the
 * top, with vibhag marks around the outside and the current matra large in
 * the centre.
 */
export function BeatChakra({
  taal,
  beatIndex,
  cycle,
  countIn,
}: {
  taal: Taal;
  beatIndex: number | null;
  cycle: number;
  countIn: number | null;
}) {
  const n = taal.matras;
  const starts = vibhagStarts(taal);
  const current = beatIndex === null ? null : beatInfo(taal, beatIndex);

  return (
    <div className="chakra" data-kind={current?.kind ?? 'idle'}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${taal.name}, ${n} matras`}>
        <defs>
          <radialGradient id="chakra-glow">
            <stop offset="0%" stopColor="var(--saffron)" stopOpacity="0.5" />
            <stop offset="100%" stopColor="var(--saffron)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Decorative inner rings */}
        <circle cx={C} cy={C} r={R - 26} className="chakra-ring" />
        <circle cx={C} cy={C} r={R - 32} className="chakra-ring faint" />

        {/* Vibhag arcs, with a gap between sections */}
        {starts.map((s, v) => {
          const end = s + taal.vibhags[v];
          return <path key={v} d={arc(s + 0.18, end - 0.18, n, R)} className="vibhag-arc" />;
        })}

        {/* Progress from sam to the current matra */}
        {current && current.matra > 1 && (
          <path d={arc(0, current.matra - 1, n, R)} className="progress-arc" />
        )}

        {Array.from({ length: n }, (_, i) => {
          const info = beatInfo(taal, i);
          const [x, y] = point(i, n, R);
          const active = beatIndex === i;
          const base = info.kind === 'sam' ? 12 : info.isVibhagStart ? 10 : 7.5;
          const r = active ? base * 1.35 : base;
          return (
            <g key={i} className={`bead ${info.kind}${active ? ' active' : ''}`}>
              {active && <circle cx={x} cy={y} r={r + 20} fill="url(#chakra-glow)" />}
              <circle cx={x} cy={y} r={r} />
            </g>
          );
        })}

        {starts.map((s, v) => {
          const [x, y] = point(s, n, LABEL_R);
          const mark = taal.marks[v];
          return (
            <text key={v} x={x} y={y} className={`mark ${mark === 'X' ? 'sam' : mark === '0' ? 'khali' : 'tali'}`}>
              {mark}
            </text>
          );
        })}
      </svg>

      <div className="chakra-centre" aria-live="off">
        {current ? (
          <>
            <span className="chakra-kind">
              {KIND_LABEL[current.kind]}
              {current.kind !== 'beat' && (
                <span className="deva" lang="hi">
                  {' '}
                  {KIND_DEVA[current.kind]}
                </span>
              )}
            </span>
            <span className="chakra-number">{current.matra}</span>
            <span className="chakra-bol">{current.bol}</span>
          </>
        ) : countIn !== null ? (
          <>
            <span className="chakra-kind">Count-in</span>
            <span className="chakra-number idle">{countIn}</span>
            <span className="chakra-bol">{taal.name}</span>
          </>
        ) : (
          <>
            <span className="chakra-kind">Matras</span>
            <span className="chakra-number idle">{n}</span>
            <span className="chakra-bol">{taal.name}</span>
          </>
        )}
      </div>
      {current && (
        <div className="chakra-avartan">
          Avartan <strong>{cycle + 1}</strong>
        </div>
      )}
    </div>
  );
}
