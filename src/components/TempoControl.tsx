import { useEffect, useId, useState } from 'react';
import { MAX_BPM, MIN_BPM } from '../music/tapTempo';
import { layaName } from '../music/taal';
import { Panel } from './controls';

export function TempoControl(props: {
  bpm: number;
  onSet: (bpm: number) => void;
  onNudge: (delta: number) => void;
  onTap: () => void;
}) {
  const inputId = useId();
  const [draft, setDraft] = useState(String(props.bpm));
  useEffect(() => setDraft(String(props.bpm)), [props.bpm]);

  const commit = () => {
    const v = Number(draft);
    if (draft.trim() !== '' && Number.isFinite(v)) props.onSet(v);
    else setDraft(String(props.bpm));
  };

  return (
    <Panel title="Laya" accent="लय" className="tempo">
      <div className="bpm-readout">
        <input
          id={inputId}
          className="bpm-input"
          type="number"
          inputMode="numeric"
          min={MIN_BPM}
          max={MAX_BPM}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          aria-label="Tempo in beats per minute"
        />
        <label htmlFor={inputId} className="bpm-unit">
          BPM
          <span className="laya-name">{layaName(props.bpm)}</span>
        </label>
      </div>
      <input
        type="range"
        className="bpm-slider"
        min={MIN_BPM}
        max={MAX_BPM}
        value={props.bpm}
        onChange={(e) => props.onSet(Number(e.target.value))}
        aria-label="Tempo"
        aria-valuetext={`${props.bpm} BPM`}
      />
      <div className="button-row">
        <button type="button" onClick={() => props.onNudge(-5)} aria-label="Slower by 5">−5</button>
        <button type="button" onClick={() => props.onNudge(-1)} aria-label="Slower by 1">−1</button>
        <button type="button" onClick={() => props.onNudge(1)} aria-label="Faster by 1">+1</button>
        <button type="button" onClick={() => props.onNudge(5)} aria-label="Faster by 5">+5</button>
      </div>
      <div className="button-row tap-row">
        <button type="button" onClick={() => props.onSet(props.bpm / 2)} title="Half tempo">
          ½×
        </button>
        <button type="button" className="tap-button" onClick={props.onTap} title="Tap along with the beat (T)">
          Tap tempo
        </button>
        <button type="button" onClick={() => props.onSet(props.bpm * 2)} title="Double tempo (dugun)">
          2×
        </button>
      </div>
    </Panel>
  );
}
